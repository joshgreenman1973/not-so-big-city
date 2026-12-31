// Serve site/ locally and run with playwright-core on Node's path:
// node bake/uxcheck.cjs http://127.0.0.1:8931/
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const base = process.argv[2] || 'http://127.0.0.1:8931/';
const start = '#22287.1,26347.1,630,100,28,0,195,490,fnm,2026,0';
async function check() {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try {
    const p = await browser.newPage({
      viewport:{width:390,height:844}, hasTouch:true, isMobile:true, reducedMotion:'reduce'
    });
    const errors = [];
    p.on('pageerror', e=>errors.push(e.message));
    const wait = f => p.waitForFunction(f, null, {timeout:25000});
    const camera = () => p.evaluate(()=>{
      const {x,y,d,az,tilt,day,min,mode,rate} = __m.st;
      return {x,y,d,az,tilt,day,min,mode,rate,weather:__m.sky.id};
    });
    const empire = () => wait(()=>!document.querySelector('#card').hidden &&
      document.querySelector('#card h2')?.textContent === 'Empire State Building');
    await p.route('**/tour.json*', r=>r.fulfill({status:503,body:''}), {times:1});
    await p.route('**/search/names.bin*', async r=>{
      await new Promise(resolve=>setTimeout(resolve,500));
      await r.continue();
    }, {times:1});
    await p.goto(base+start, {waitUntil:'domcontentloaded'});
    await wait(()=>window.__m?.stats.frames>2);
    const initial = await camera();
    await p.fill('#q','empire');
    await p.press('#q','Enter');
    await empire();
    await p.click('#cardFold');
    assert(await p.isVisible('#card h2') && !await p.isVisible('#card dl'));
    await p.click('#cardFold');
    await p.waitForSelector('#card dl');
    await p.click('#previousView');
    await wait(()=>history.state?.city?.next);
    assert.deepEqual(await camera(),initial);
    await p.click('#nextView');
    await empire();

    await p.fill('#q','temporary');
    await p.click('#clearSearch');
    assert.match(await p.innerText('#res'),/^Recent places\s+Empire State Building/i);
    await p.click('#forgetPlaces');
    assert.doesNotMatch(await p.innerText('#res'),/Recent places/i);
    await p.keyboard.press('Escape');
    await p.click('#explore');
    await p.click('#tourStatus button');
    await p.waitForSelector('#stops button');
    await p.click('#shortcuts [data-try=lives]');
    await p.selectOption('#lifeB','3');
    await p.check('#lifeMoving');
    await p.click('#lifeAny');
    await wait(()=>__m.vsel?.v.life);
    assert.equal(await p.evaluate(()=>__m.vsel.v.life.boro),3);
    await p.goBack();
    await empire();

    // Check the actual stop interval on buses in traffic. Deliberately vary
    // the last stop computed for another bus sharing the service table.
    await wait(()=>__m.mv.vis.some(v=>v.s?.kind===0 && !v.live));
    const checked = await p.evaluate(()=>{
      const {mv,st} = __m;
      let count = 0;
      for (const {s,q,off,live} of mv.vis) {
        if (s?.kind!==0 || live) continue;
        const prev = s.k;
        try {
          s.k = -1;
          const w = mv.where(s,q,off,st.min*60);
          if (!w) continue;
          const a = s.po[w.p];
          if (w.k<0 || w.k>=w.n || (w.k && s.pd[a+w.k]>w.d+.6) ||
              (w.k+1<w.n && s.pd[a+w.k+1]<w.d-.6)) throw Error('Invalid stop for trip '+q);
          count++;
        } finally { s.k=prev; }
      }
      return count;
    });
    assert(checked>0);
    assert.deepEqual(errors,[]);
    console.log('Passed search, phone cards, history, tour retry, borough selection and',checked,'bus positions.');
  } finally { await browser.close(); }
}
check().catch(e=>{console.error(e);process.exitCode=1;});
