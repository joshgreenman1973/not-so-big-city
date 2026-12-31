"""Build the street-level litter weights from public Scorecard ratings.
Run from the project root after shift.npy. Source CSVs are cached in raw/.
One byte per 32 m square, south first. Low nibble: mean street percentage
below acceptable, in steps of 2 points. High nibble: sidewalk, in points.
"""
import gzip
from pathlib import Path
import subprocess

import numpy as np
import pandas as pd
import shapely as sh

from planim import model


def source(key):
    dest = Path('raw') / (key + '.csv')
    if not dest.exists():
        url = f'https://data.cityofnewyork.us/api/v3/views/{key}/export.csv'
        subprocess.run(['curl', '-fsSL', '--retry', '2', url, '-o', str(dest)], check=True)
    return pd.read_csv(dest)


def build():
    data = source('rqhp-hivt')
    sections = source('7vgu-qbur')
    # Last twelve published months under the old criteria. Blank means no
    # observation, not zero. Each reported month has the same weight.
    data = data[data.Month.between('2022 / 10', '2023 / 09')].copy()
    cols = ['Acceptable Streets %', 'Acceptable Sidewalks %']
    assert data.Month.nunique() == 12
    missing = data['Cleaning Section'] == 'Unspecified'
    assert set(data.loc[missing, 'District']) == {'BKN16'}
    data.loc[missing, 'Cleaning Section'] = 'BKN16'
    monthly = data.groupby(['Cleaning Section', 'Month'])[cols].mean()
    assert monthly.groupby(level=0).count().min().min() >= 10
    scores = monthly.groupby(level=0).mean()
    assert set(sections.SECTION) - set(scores.index) == {'BKN161', 'BKN162'}
    assert len(sections) == sections.SECTION.nunique() == 232
    assert scores.min().min() >= 0 and scores.max().max() <= 100
    step = 32
    xy = np.arange(step / 2, 48000, step)
    # Equal-section mean in cells outside a section, e.g. on a boundary.
    def weight(pair):
        street, sidewalk = np.clip(np.rint((100 - pair) / [2, 1]), 0, 15).astype(int)
        return int(street + 16 * sidewalk)

    grid = np.full((len(xy), len(xy)), weight(scores.mean().values), dtype=np.uint8)
    for row in sections.itertuples():
        shape = sh.transform(sh.from_wkt(row.multipolygon), model)
        assert np.isfinite(sh.get_coordinates(shape)).all() and not shape.is_empty
        sh.prepare(shape)
        x0, y0, x1, y1 = np.searchsorted(xy, shape.bounds)
        inside = sh.contains_xy(shape, xy[None, x0:x1], xy[y0:y1, None])
        assert inside.any(), row.SECTION
        # Brooklyn 16 has two scores each month without section identifiers.
        # Use the pooled district mean on both sides of the boundary.
        key = 'BKN16' if row.DISTRICT == 'BKN16' else row.SECTION
        grid[y0:y1, x0:x1][inside] = weight(scores.loc[key].values)
    result = gzip.compress(grid.tobytes(), compresslevel=9, mtime=0)
    Path('site/scorecard.bin').write_bytes(result)
    print(len(sections), 'sections,', len(data.dropna(subset=cols)), 'observations,', len(result), 'bytes')


if __name__ == '__main__':
    build()
