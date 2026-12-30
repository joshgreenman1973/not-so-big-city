"""Choose a view of each monument using the same trees and footprints as the city."""
import numpy as np
import shapely as sh
from scipy.spatial import cKDTree


def views(rows, buildings, elevation):
    trees = np.load('work/trees.npz')
    xy = np.column_stack((trees['x'], trees['y']))
    height, radius = trees['h'], trees['r']
    near = cKDTree(xy)
    walls = sh.STRtree(buildings)
    result = []
    for row in rows:
        x, y, z, angle, _, figure, base = row[:7]
        extra = row[13]
        x, y, z = x/10, y/10, z/100
        h = 7.7 if extra == 8 else max(1, (figure+base)/100)
        distance = max(45, round(3.15*h), 76 if extra == 8 else 0)
        # Prefer a three-quarter view of the front. Buildings block a sightline.
        # Under tree cover try both a low view under the branches and a high one.
        az = np.arange(0, 360, 10)
        tilt = np.array([18, 28, 40, 52])[:, None]
        dx, dy = -np.sin(np.radians(az)), -np.cos(np.radians(az))
        reach = distance*np.cos(np.radians(tilt))
        face = 270 - np.degrees(angle/1000)
        delta = abs((az-face+180)%360-180)
        score = abs(delta-23)/100 + abs(tilt-28)/42
        paths = np.stack((np.stack((x+2*dx, y+2*dy),axis=-1),
                          np.stack((x+distance*dx, y+distance*dy),axis=-1)),axis=1)
        blocked = walls.query(sh.linestrings(paths),predicate='intersects')[0]
        score[:,blocked] += 30
        ids = near.query_ball_point([x,y], distance+12)
        if ids:
            pts = xy[ids]
            tx, ty = (pts-[x,y]).T[:,None,None,:]
            ground = np.nan_to_num(elevation(*pts.T)-z)
            along = dx[:,None]*tx + dy[:,None]*ty
            across = abs(dy[:,None]*tx - dx[:,None]*ty)
            active = (along > .4) & (along < reach[:,:,None]+1)
            u = np.clip(along/reach[:,:,None],0,1)
            r = np.maximum(radius[ids],.5)
            ht = height[ids]
            cam = distance*np.sin(np.radians(tilt))
            for target in (.15, .55, .93):
                ray = u*cam[:,:,None] + (1-u)*h*target - ground
                # Approximate each crown by an ellipsoid, with room for the subject.
                side = np.maximum(0, across-(1-u)*min(1.6,.2*h))
                gap = (side/(r+1))**2 + ((ray-.67*ht)/(.41*ht+1))**2
                cost = np.where((side<.45)&(ray<ht),4,np.clip(1.55-gap,0,1.55))
                score += 9*np.sum(cost*active,axis=-1)
        i,j = np.unravel_index(np.argmin(score),score.shape)
        result.append([distance, int(az[j]), int(tilt[i,0])])
    return result


if __name__ == '__main__':
    # Recompute the cameras alone after a change to the tree or building data.
    import json
    from pathlib import Path
    from dem_check import at
    path = Path('site/statues.json')
    data = json.loads(path.read_text())
    footprints = sh.from_wkb(np.load('work/fp_model.npy',allow_pickle=True))
    data['views'] = views(data['rows'], footprints, at)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':')))
