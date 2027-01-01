// Serve site/ and run with the same Chrome setup as insidecheck.cjs.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8993/';
async function check(){
  const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try {
    const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text()))errors.push(m.text())});
    const corner='#22169,26881,215,35,1,0,175,';
    await p.goto(base+corner+'1280,wm,2026,0,debug',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__m?.roads.counts?.lightPatches>0 && __m.folk.ready);
    // Keep only the signal lenses. A hidden layer must leave no streaks.
    const toggle=async ids=>{
      const frame=await p.evaluate(ids=>{
        for(const id of ids)document.getElementById(id).click();
        __m.poke();
        return __m.stats.frames;
      },ids);
      await p.waitForFunction(n=>__m.stats.frames>n,frame);
    };
    await toggle(['ck','cars','trucks','cycles','lights']);
    await p.waitForFunction(()=>__m.roads.counts.lightPatches>0 && !__m.mv.full.bus.n);
    await toggle(['signals']);
    await p.waitForFunction(()=>__m.roads.counts.lightPatches===0);
    await toggle(['cars','trucks']);
    await p.waitForFunction(()=>__m.roads.counts.lightPatches>0);
    await p.evaluate(v=>__m.go(v),corner+'800,w,2026,0');
    await p.waitForFunction(()=>__m.U.uRain.value===0 && __m.U.uNight.value===0 && __m.roads.counts.lightPatches===0);
    assert.deepEqual(errors,[]);
    console.log('Passed wet road lights, layer switches and dry daylight cutoff.');
  }finally{await b.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
