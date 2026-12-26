const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
 try{
 const p=await b.newPage({viewport:{width:1440,height:980},acceptDownloads:true});
 const err=[];p.on('pageerror',e=>{console.log('PAGE',e);err.push(e.message)});p.on('console',m=>{if(m.type()==='error'){err.push(m.text().slice(0,100));console.log('ERROR',m.text().slice(0,150))}});
 const loc=pathToFileURL(process.argv[2]?path.resolve(process.argv[2]):path.join(root,'06-VSCF视觉风格克隆/风格工作台.html')).href;
 let preview;
 p.on('request',r=>{if(/^https?:/.test(r.url()))err.push('unexpected network request')});
 const click=s=>p.locator(s).first().click({timeout:3500});
 async function check(n){
  await p.waitForFunction(()=>Array.from(document.images).every(i=>!i.getAttribute('src')||(i.complete&&i.naturalWidth)),null,{timeout:5000});
  if(n==='home')preview=await p.screenshot({type:'jpeg',quality:86});
  const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  assert(size[0]<=size[1]+1,JSON.stringify({n,size}));
 }
 await p.goto(loc);await check('home');
 assert.equal(await p.locator('.card').count(),6);
 await p.fill('#query','朱红墨迹');assert.equal(await p.locator('.card').count(),1);
 await p.fill('#query','');await click('a[href="#case/SC-0002"]');await check('detail');
 await click('[data-v=plate]');await check('plate');
 await click('[data-act=zoom]');await p.keyboard.press('Escape');
 const dl=async s=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:6000}),click(s)]);return fs.readFileSync(await d.path(),'utf8')};
 assert((await dl('[data-act=svg]')).includes('UNED'));
 await click('details summary');assert((await dl('[data-act=doc]')).includes('校'));
 await click('a[href="#compare/SC-0002"]');await p.selectOption('#right','SC-0005');await click('[data-v=chartFile]');await check('charts');
 await p.selectOption('#left','SC-0005');assert.equal(await p.locator('#right').inputValue(),'SC-0002');
 await click('nav a[href="#studio"]'); await click('[data-act=sample]');await check('studio');
 await p.setInputFiles('#proof',{name:'proof.jpg',mimeType:'image/jpeg',buffer:preview});await p.waitForSelector('[data-act=inspect]',{timeout:5000});
 await p.check('[data-check="0"]');await p.fill('#notes','本地结果复核');
 const draft=JSON.parse(await dl('[data-act=draft]'));assert.equal(draft.draft.evidence,'proof.jpg');assert.equal(draft.draft.notes,'本地结果复核');assert(!JSON.stringify(draft).includes('data:image/'));assert(draft.prompts.en.theme.includes('机器人'));
 p.on('dialog',d=>d.accept());
 await p.fill('#theme','<b>test</b> 书市');await p.fill('#must','校对稿 123');await p.selectOption('#target','chart');await click('[data-act=format][data-v=en]');
 const plan=JSON.parse(await dl('[data-act=export]'));assert.equal(plan.mode,'cross');assert.equal(plan.required,'校对稿 123');
 await p.setInputFiles('#file',{name:'试读.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(draft))});
 await p.waitForFunction(()=>document.querySelector('#theme').value.includes('机器人'),null,{timeout:3500});
 for(let i=1;i<=6;i++){
  await p.goto(loc+'#studio/SC-000'+i);await p.waitForFunction(id=>document.querySelector('#choose')?.value===id,'SC-000'+i);
  await p.fill('#theme','NEW'+i);await p.selectOption('#target','art');
  for(let mode of ['strict','balanced','cross']){
   await click('[data-act=level][data-v='+mode+']');
   for(let type of ['zh','en','text']){
    await click('[data-act=format][data-v='+type+']');
    const s=await p.locator('#out').textContent();assert(s.includes('NEW'+i));assert(!s.includes('{主题槽位}'));
    if(type!=='text'){const v=JSON.parse(s);assert.equal(v.mode,mode);assert.equal(v.case_id,'SC-000'+i);if(mode==='strict')assert.equal(Object.keys(v.locked).length,i>4?17:16)}
   }
  }
 }
 await p.setViewportSize({width:390,height:844});
 for(const page of ['gallery','case/SC-0003','compare/SC-0003','studio/SC-0006']){
  await p.goto(loc+'#'+page);await p.waitForTimeout(100);await check('mobile-'+page.split('/')[0]);
 }
 await p.goto(pathToFileURL(path.resolve(root,'10-信息图形自动化设计系统/图形工作台.html')).href);await click('#chartBtn');
 assert.equal(await p.locator('#theme option[value^="SC-"]').count(),6);
 assert.equal(await p.locator('#theme option[value="custom"]').count(),1);
 await p.selectOption('#sample','case');await p.waitForTimeout(150);
 let reference;
 for(let i=1;i<=6;i++){
   await p.selectOption('#theme','SC-000'+i);await p.waitForTimeout(120);
   const rects=await p.locator('#art svg [data-index]').evaluateAll(ns=>ns.map(n=>{const {x,y,width,height}=n.getBBox();return [x,y,width,height]}));
   assert.equal(rects.length,17);
   if(reference)assert.deepEqual(rects,reference);else reference=rects;
 }
 console.log('PASS: chart studio 6 VSCF themes, 17 marks each');
 assert.deepEqual(err,[]);console.log('PASS: 6 cases x 3 modes x 3 formats, downloads + draft import, desktop and mobile');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
