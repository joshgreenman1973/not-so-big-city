// With site/ served locally, run with playwright-core on Node's path:
// node bake/clockcheck.cjs http://127.0.0.1:8931/
const {chromium}=require('playwright-core'), assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8931/';
const out=process.argv[3];
async function check(){
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
 try {
  const errors=[];
  const p=await b.newPage({timezoneId:'Asia/Tokyo',viewport:{width:375,height:812},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  p.on('pageerror',e=>{console.log(e.message); errors.push(e.message);});
  const shot=async name=>{if(out)await p.screenshot({path:out+name+'.png'});};
  const input=async(sel,val)=>{await p.fill(sel,val);await p.locator(sel).blur();};
  const wait=f=>p.waitForFunction(f,null,{timeout:30000});
  const ready=()=>wait(()=>window.__m?.stats.frames>3);
  const address=base+'address.html?t=50-64&b=1046946';
  await p.goto(address,{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#sun');
  await shot('address');
  for(const [query,name] of [['empire','Empire State Building'],['esb','Empire State Building'],['the met','Metropolitan Museum of Art'],['1 wtc','One World Trade Center'],['gct','Grand Central Terminal'],['350 5 av','350']]){
    await p.fill('#find input',query);
    await p.waitForFunction(t=>document.querySelector('#h0')?.innerText.includes(t),name,{timeout:9000});
    assert((await p.locator("#h0").innerText()).includes(name));
  }
  await p.keyboard.press('Escape');
  await p.goto(address+'&light=2028-02-29T12:30',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#sunDate');
  assert.equal(await p.inputValue('#sunDate'),'2028-02-29');
  assert.equal(await p.inputValue('#sunTime'),'12:30');
  await input('#sunDate','2028-03-12');
  await input('#sunTime','13:16');
  assert.equal(new URL(p.url()).searchParams.get('light'),'2028-03-12T13:15');
  await p.locator('#sun').press('ArrowDown');
  assert.equal(new URL(p.url()).searchParams.get('light'),'2028-03-12T13:30');
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForSelector('#sunTime');
  assert.equal(await p.inputValue('#sunTime'),'13:30');
  assert.equal(await p.inputValue('#sunDate'),'2028-03-12');
  await p.click('#sections a[href="#districts"]');
  await wait(()=>document.querySelector('#sections [aria-current]').hash==='#districts');
  await p.click('#sections a[href="#sunlight"]');
  await shot('sungraph');
  await p.click('#seeLight');await ready();
  assert.deepEqual(await p.evaluate(()=>[__m.st.day,__m.st.min,__m.st.rate]),[72,810,0]);
  await p.waitForSelector('#card .ap');
  assert.equal(new URL(await p.locator('#card .ap').evaluate(a=>a.href)).searchParams.get('light'),'2028-03-12T13:30');
  await p.click('#bSun');await p.click('#sun .expand');
  await input('#clockDate','2028-02-29');
  await input('#clockTime','17:43');
  assert.deepEqual(await p.evaluate(()=>[__m.st.day,__m.st.min,__m.st.rate]),[60,1063,0]);
  assert.equal(await p.inputValue('#clockDate'),'2028-02-29');
  assert.equal(await p.inputValue('#clockTime'),'17:43');
  await shot('leap');
  await p.click('#dusk');
  assert.equal(await p.innerText('#dusk small'),await p.getAttribute('#dusk','title').then(t=>t.replaceAll('.','')));
  await p.click('#nw');
  await wait(()=>__m.st.now && __m.st.rate===1);
  await p.click('#pp');
  assert(await p.isHidden('#observation'));
  assert.equal(await p.getAttribute('#wxNow','aria-pressed'),'false');
  await p.click('[data-w=snow][data-a=heavy]');
  await input('#clockTime','00:01');
  assert.deepEqual(await p.evaluate(()=>[__m.st.min,__m.st.rate,__m.sky.id,__m.sky.amt]),[1,0,'snow',1]);
  for (const width of [320,375,768,1280]){
    await p.setViewportSize({width,height:width>600?900:760});
    await p.waitForTimeout(250);
    const overflow=await p.evaluate(()=>['#bar','#sun','#clockFields'].map(sel=>{const el=document.querySelector(sel);return [sel,el.scrollWidth-el.clientWidth];}));
    console.log(width,overflow);
    await shot('clock'+width);
    assert(overflow.every(([_,n])=>n<2));
  }
  assert.deepEqual(errors,[]);
  console.log('Passed calendar, sharing, sunlight, weather and layout checks.');
 }finally{await b.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
