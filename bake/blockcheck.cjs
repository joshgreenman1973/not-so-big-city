// With site/ served locally and playwright-core on Node's path:
// node bake/blockcheck.cjs http://127.0.0.1:8931/
// Compare three render paths in ONE loaded scene. No disk or server files are changed.
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const base = process.argv[2] || 'http://127.0.0.1:8931/';
const midtown = '#21900,26100,9300,353,38,6,180,880,f,2026,0';
const harbor = '#20900,20300,1000,25,26,6,303,1000,fc~sandy,2026,0';
async function check() {
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try {
    const page=await browser.newPage({viewport:{width:1190,height:820},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Switch only submission of hidden geometry. Keep both the color-block layer
    // and the shader's 1700–1750 m transition enabled in every comparison.
    await page.route('**/app.js',async route=>{
      const response=await route.fetch(), source=await response.text();
      const marker="pass('color', U.uBk.value > .5, view);";
      if(!source.includes(marker)) return route.fulfill({response});
      const body=source.replace('city_.show(true, view);', 'city_.show(true, window.testPath<2?null:view);')
        .replace(marker,"pass('color', window.testPath!==0 && U.uBk.value > .5, window.testPath<2?null:view);")
        .replace('window.__m = {','window.__m = { get target(){return rt;},');
      await route.fulfill({response,body});
    });
    await page.goto(new URL(midtown,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__m?.U.uBk.value && __m.blocks.size>250);
    assert(await page.evaluate(()=>!!__m.target),'Update the test hooks for this app.js');
    for(const [name,url] of [['Midtown',midtown],['Sandy',harbor]]) {
      if(name!=='Midtown') await page.evaluate(h=>__m.go(h),url);
      await page.waitForTimeout(4000);
      const results=await page.evaluate(()=>{
        const {R,bench,stats,target}=__m;
        const measure=path=>{
          window.testPath=path;
          bench(2);
          const {full}=bench(8);
          const pixels=new Uint8Array(target.width*target.height*4);
          R.readRenderTargetPixels(target,0,0,target.width,target.height,pixels);
          return {pixels,full,triangles:stats.tri,calls:stats.calls};
        };
        const {pixels:base,...unculled}=measure(0);
        const compare=path=>{
          const {pixels,...stats}=measure(path);
          let changed=0;
          for(let i=0;i<base.length;i+=4)
            if(base[i]!==pixels[i]||base[i+1]!==pixels[i+1]||base[i+2]!==pixels[i+2]) changed++;
          return {...stats,changed};
        };
        return {unculled,grouped:compare(1),current:compare(2),pixels:base.length/4,
          gl:R.getContext().getError(),nonempty:base.some((v,i)=>!(i%4)&&v!==base[0])};
      });
      console.log(name,results);
      assert.equal(results.gl,0);
      assert(results.nonempty);
      assert(results.grouped.triangles<results.unculled.triangles);
      assert(results.current.triangles<=results.grouped.triangles);
      assert(results.current.changed/results.pixels<.001);
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
check().catch(e=>{console.error(e);process.exitCode=1;});
