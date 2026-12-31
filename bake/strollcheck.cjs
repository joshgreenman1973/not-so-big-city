// Serve site/ locally, then node bake/strollcheck.cjs http://127.0.0.1:8931/
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:8931/';
const start = '#23213,28297.8,215,118.8,32,0,319,740,f,2026,0,debug';
async function check() {
  const browser = await chromium.launch({channel:'chrome', args:['--enable-gpu']});
  try {
    const p = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'});
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text())) errors.push(m.text()); });
    await p.goto(base+start, {waitUntil:'domcontentloaded'});
    await p.waitForFunction(() => window.__m?.folk.ready && __m.stats.frames>4);
    assert(await p.evaluate(async () => {
      const { mapMatches } = await import('./mapplaces.js');
      const hits = await mapMatches('us open',{x:23213,y:28298},[]);
      return hits[0]?.name === 'National Tennis Center';
    }));
    const frame = () => p.evaluate(() => {
      const {st,occ} = __m;
      return {x:st.ex,y:st.ey,az:st.az,wall:occ(st.ex,st.ey)};
    });
    const dist = (p,q) => Math.hypot(p.x-q.x,p.y-q.y);
    // Walk must still find a real sidewalk with crowd rendering off, on
    // both sides of a tile boundary. The former 500 m lookup returned null.
    const walks = await p.evaluate(async () => {
      document.querySelector('#walkers').checked = false;
      const {folk,occ} = __m;
      const find = (x,y) => folk.spot(x,y,120,(a,b)=>!occ(a,b),119);
      return Promise.all([find(23213,28297.8),find(22999,28880),find(23001,28880)]);
    });
    assert(walks.every(Boolean));
    assert(dist(walks[1],walks[2])<40);
    await p.locator('#bWalk').tap();
    await p.waitForFunction(() => __m.st.walk);
    const first = await frame();
    assert(!first.wall && dist(first,{x:23213,y:28297.8})>3);
    const btn = p.locator('#stride');
    for (const [width,height] of [[320,568],[844,390],[390,844]]) {
      await p.setViewportSize({width,height});
      await p.waitForTimeout(170);
      const hit = await btn.evaluate(b => {
        const r = b.getBoundingClientRect(), row = b.parentElement;
        return [r.height,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b,row.scrollWidth-row.clientWidth];
      });
      assert(hit[0]>=44 && hit[1] && hit[2]<=1, width+'px '+hit);
    }
    const before = await frame();
    await btn.tap();
    const step = await frame();
    assert(Math.abs(dist(before,step)-.82)<.05, 'tap to step');
    const cdp = await p.context().newCDPSession(p);
    const r = await btn.boundingBox();
    const finger = (type,dx=0) => cdp.send('Input.dispatchTouchEvent',{type, touchPoints:
      type==='touchEnd'||type==='touchCancel'?[]:[{x:r.x+r.width/2+dx,y:r.y+r.height/2}]});
    await finger('touchStart');
    await p.waitForFunction(([x,y])=>Math.hypot(__m.st.ex-x,__m.st.ey-y)>.45,[step.x,step.y]);
    await finger('touchMove',40);
    await p.waitForFunction(az=>Math.abs(__m.st.az-az)>4,step.az);
    await finger('touchEnd');
    const end = await frame();
    await p.waitForTimeout(350);
    assert(dist(end,await frame())<.001);
    await finger('touchStart');
    await finger('touchCancel');
    await p.waitForTimeout(350);
    assert(dist(end,await frame())<.001);
    await btn.press('Enter');
    assert(dist(end,await frame())>.65);
    await p.locator('#bWalk').tap();
    await p.waitForFunction(()=>!__m.st.walk);
    assert(!await btn.isVisible());
    assert.deepEqual(errors,[]);
    console.log('Sidewalks, phone sizing, step, hold, steering, cancel, keyboard and exit passed.');
  } finally { await browser.close(); }
}
check().catch(e => { console.error(e); process.exitCode=1; });
