// Run against a local static server: FREQ_TEST_URL=http://localhost:4173/freq/ node tests/freq-studio-browser.cjs
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'freq-studio-'));const sr=16000,n=sr*8,wav=Buffer.alloc(44+n*2);wav.write('RIFF');wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)wav.writeInt16LE(Math.round(Math.sin(i/sr*2*Math.PI*220)*Math.exp(-((i/sr)%.4167)*8)*20000),44+i*2);const audio=path.join(dir,'Studio Artist - Test Release.wav');await fs.writeFile(audio,wav);
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{const page=await browser.newPage({acceptDownloads:true});const errors=[];let uploads=0;page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')uploads++;});await page.goto((process.env.FREQ_TEST_URL||'http://localhost:4173/freq/')+'#studio');
 await page.locator('#studio-style').selectOption('after-hours');await page.locator('#studio-generate').click();assert.match(await page.locator('#studio-status').textContent(),/audio file/);
 const title=page.locator('#studio-title'),artist=page.locator('#studio-artist');
 assert.equal(await title.inputValue(),'');
 assert.equal(await artist.inputValue(),'');
 const tagged=path.join(dir,'Different Artist - Different Title.mp3');
 execFileSync('ffmpeg',['-v','error','-i',audio,'-metadata','title=Tagged Title','-metadata','artist=Tagged Artist',tagged]);
 async function upload(file){
  await page.locator('#studio-audio').setInputFiles(file);
  await page.waitForFunction(()=>document.querySelector('#studio-status').textContent.startsWith('Track loaded /')&&!document.querySelector('#studio-audio').disabled);
 }
 await upload(tagged);
 assert.equal(await title.inputValue(),'Tagged Title');
 assert.equal(await artist.inputValue(),'Tagged Artist');
 await upload({name:'Solo Title.wav',mimeType:'audio/wav',buffer:wav});
 assert.equal(await title.inputValue(),'Solo Title');
 assert.equal(await artist.inputValue(),'');
 await artist.fill('Manual Artist');
 await page.locator('[data-view=overview]').click();
 await page.locator('[data-view=studio]').click();
 assert.equal(await artist.inputValue(),'Manual Artist');
 await upload(audio);
 assert.equal(await title.inputValue(),'Test Release');
 assert.equal(await artist.inputValue(),'Studio Artist');
 const tempo=page.locator('#studio-bpm');
 assert.ok(Math.abs(Number(await tempo.inputValue())-144)<2);
 assert.match(await tempo.inputValue(),/^\d+$/);
 for(const [input,expected] of [['145.1','145'],['145.8','146']]){
  await tempo.fill(input);
  await tempo.press('Tab');
  assert.equal(await tempo.inputValue(),expected);
 }
 await tempo.fill('140');
await page.locator('#studio-art').setInputFiles(path.resolve(__dirname,'../images/catalog-photo.jpg'));await page.waitForFunction(()=>document.querySelector('#studio-status').textContent.includes('Artwork ready'));
 await page.locator('#studio-analyze').click();await page.waitForFunction(()=>document.querySelector('#studio-status').textContent.includes('Suggested:'));assert.ok(Number(await page.locator('#studio-start').inputValue())>=0);assert.equal(await tempo.inputValue(),'140');
 if(!await page.locator('#wave-precision').getAttribute('open').then(v=>v!==null))await page.locator('#wave-precision summary').click();await page.locator('#studio-start').fill('7');await page.locator('#studio-duration').fill('5');await page.locator('#studio-generate').click();assert.match(await page.locator('#studio-status').textContent(),/valid section/);
 if(!await page.locator('#wave-precision').getAttribute('open').then(v=>v!==null))await page.locator('#wave-precision summary').click();await page.locator('#studio-start').fill('0');await page.locator('#studio-style').selectOption('all');await page.locator('#studio-generate').click();await page.waitForFunction(()=>document.querySelectorAll('#studio-results video').length===3,null,{timeout:60000});await page.waitForFunction(()=>!document.querySelector('#studio-generate').disabled);
 for(let i=0;i<3;i++){const wait=page.waitForEvent('download');await page.locator('#studio-results a.primary').nth(i).click();const dl=await wait,file=path.join(dir,dl.suggestedFilename());await dl.saveAs(file);const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]));const v=info.streams.find(s=>s.codec_type==='video');assert.equal(v.width,1080);assert.equal(v.height,1920);assert.ok(info.streams.some(s=>s.codec_type==='audio'));execFileSync('ffmpeg',['-v','error','-i',file,'-f','null','-']);}
 await page.locator('[data-view=overview]').click();await page.locator('[data-view=studio]').click();assert.equal(await page.locator('#studio-results video').count(),3);await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);assert.equal(uploads,0);console.log('Passed: input errors, audio analysis, all three video exports and decode checks, result retention, mobile layout, no uploads.');
 }finally{await browser.close();await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
