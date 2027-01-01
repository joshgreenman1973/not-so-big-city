// Serve site/ first. This exercises the actual controls with a phone viewport.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8993/';
async function check(){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const p=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text()))errors.push(m.text())});
    p.setDefaultTimeout(15000);
    await p.goto(base+'#23213,28297.8,215,118.8,32,0,195,870,f,2026,0,debug',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__m?.folk.ready&&__m.stats.frames>4);
    const at=()=>p.evaluate(()=>{const s=__m.st;return [s.ex,s.ey,s.az,s.bike,s.min]});
    const fits=s=>p.locator(s).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0 && r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;
    });
    const start=await p.evaluate(()=>[__m.st.x,__m.st.y,__m.st.d]);
    await p.tap('#explore');
    await p.tap('[data-try=inside]');
    await p.waitForSelector('#inside[open]');
    for(const key of ['grand-central','library','guggenheim','lyceum','diner']){
      await p.selectOption('#venue',key);
      assert.equal(new URL(p.url()).searchParams.get('inside'),key);
      assert(await fits('#roomExit')&&await fits('.roomFoot'));
      const labels=new Set();
      for(let i=0;i<3;i++){
        labels.add(await p.innerText('#roomLabel'));
        await p.tap('#roomNext');
        const v=new URL(p.url()).searchParams.get('roomView');
        assert.equal(v,i===2?null:String(i+2));
      }
      assert.equal(labels.size,3);
      assert.equal(await p.isVisible('#curtain'),key==='lyceum');
      if(key==='lyceum'){
        assert(await fits('#curtain'));
        for(const state of ['true','false']){
          await p.tap('#curtain');
          assert.equal(await p.getAttribute('#curtain','aria-pressed'),state);
        }
      }
    }
    await p.tap('#roomExit');
    await p.waitForFunction(()=>!location.search.includes('inside'));
    assert.deepEqual(await p.evaluate(()=>[__m.st.x,__m.st.y,__m.st.d]),start);
    await p.tap('#explore');await p.tap('[data-try=bike]');
    await p.waitForFunction(()=>__m.st.bike&&__m.roads.bikePaths().length>0);
    assert(await fits('#wh'));
    const [x,y,a,,minute]=await at();
    assert.equal(minute,870);
    await p.keyboard.down('ArrowUp');
    await p.waitForFunction(([x,y])=>Math.hypot(__m.st.ex-x,__m.st.ey-y)>6,[x,y]);
    await p.keyboard.down('ArrowDown');
    await p.waitForFunction(()=>document.querySelector('#speed').textContent==='0 mph');
    await p.keyboard.up('ArrowUp');await p.keyboard.up('ArrowDown');
    await p.keyboard.down('ArrowLeft');
    await p.waitForFunction(a=>Math.abs(__m.st.az-a)>2,a);
    await p.keyboard.up('ArrowLeft');
    await p.tap('#bikeMode');assert.equal((await at())[3],false);
    await p.tap('#bikeMode');assert.equal((await at())[3],true);
    await p.waitForFunction(()=>location.hash.includes('wB'));
    await p.tap('#bWalk');
    assert(!await p.evaluate(()=>__m.st.bike||__m.st.walk));
    assert.deepEqual(errors,[]);
    console.log('Passed five interiors, fifteen viewpoints, camera restoration, cycling, braking, steering and dismounting.');
  } finally {await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
