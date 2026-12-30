// After packing, run with Node, playwright-core and Chrome installed.
// Intercept requests for the built files so this works without a server.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const root = new URL('../site/16-bit/', import.meta.url);
const page = readFileSync(new URL('index.html', root), 'utf8');
const ids = Object.keys(JSON.parse(page.split('const PLACES=')[1].split(';\n')[0]));
const browser = await chromium.launch({channel: process.env.CHROME_CHANNEL || 'chrome'});
try {
  const p = await browser.newPage({viewport: {width: 1160, height: 800}});
  const errors = [];
  p.on('pageerror', e => errors.push(e.stack));
  let fail = '';
  await p.route('**/*', route => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!name) return route.fulfill({body: page, contentType: 'text/html'});
    if (!ids.some(id => name === id+'.json')) return route.fulfill({status: 404});
    if (name === fail) return route.fulfill({status: 503});
    return route.fulfill({body: readFileSync(new URL(name, root)), contentType: 'application/json'});
  });
  async function ready(id) {
    await p.waitForFunction(id => document.querySelector('#load button') ||
      (window.__p?.D.id === id && __p.ft.length >= 3 && document.querySelector('#load').hidden), id, {timeout: 10000});
    assert.equal(await p.locator('#load').isHidden(), true, 'Failed to draw '+id);
    assert.equal(await p.evaluate(() => __p.free(__p.me.x,__p.me.y)), true, 'Blocked start in '+id);
    assert.deepEqual(errors, []);
  }
  await p.goto('https://pixel.test/#place=coney&spot=wheel&year=2026&season=summer&stop=1');
  await ready('coney');
  // A failed switch must leave the old neighborhood usable at the same URL.
  const url = p.url();
  fail = 'slope.json';
  await p.selectOption('#place','slope');
  await p.getByRole('button',{name:/Stay in/}).click({timeout: 4000});
  assert.equal(p.url(),url);
  assert.equal(await p.inputValue('#place'),'coney');
  await ready('coney');
  await p.selectOption('#place','slope');
  const retry = p.getByRole('button',{name:'Try again'});
  await retry.waitFor({timeout: 4000});
  fail = '';
  await retry.click();
  await ready('slope');
  for (const id of [...ids.filter(k=>k!=='slope' && k!=='coney'),'coney','slope']) {
    await p.selectOption('#place',id);
    await ready(id);
    if (id==='stadium') assert.equal(await p.evaluate(()=>__p.st.zoom), 1);
    if (id==='washsq') {
      const card = await p.evaluate(()=>{
        const {tap,D,T}=__p;
        const q=D.stat.find(q=>q[4].includes('Garibaldi'));
        tap(...T(q[0],q[1]));
        return [document.querySelector('#card b').textContent,document.querySelector('#model').hash];
      });
      assert.equal(card[0],'Giuseppe Garibaldi');
      assert.match(card[1],/^#22287\.\d,26347\.\d,\d+,\d+,\d+,0,/);
      await p.click('#dismiss');
    }
    await p.evaluate(()=>{
      for (const id of ['top','turn','weather']) document.getElementById(id).click();
      __p.ft.length=0;
    });
    await p.waitForFunction(()=>__p.st.top && __p.ft.length>=2,null,{timeout:5000});
    await p.evaluate(()=>{document.getElementById('top').click();__p.ft.length=0});
    await p.waitForFunction(()=>!__p.st.top && __p.ft.length>=2,null,{timeout:5000});
    assert.deepEqual(errors, []);
  }
  await p.click('#in');
  await p.selectOption('#place','rock');
  await ready('rock');
  assert.equal(await p.evaluate(()=>__p.st.zoom),4,'retain a zoom chosen by hand');
  console.log('Drew',ids.length,'neighborhoods in both views. Return visits and failed requests recovered.');
} finally {
  await browser.close();
}
