const {chromium}=require('playwright');
const assert=require('node:assert/strict');

// An alternating loud kick and quiet beat reproduces the half-time ambiguity.
function pulseTrack(bpm,weakBeat){
 const sampleRate=16000,length=sampleRate*18,beatSamples=sampleRate*60/bpm;
 const wav=Buffer.alloc(44+length*2);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);
 wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);
 wav.writeUInt32LE(length*2,40);
 for(let i=0;i<length;i++){
  const beat=Math.floor(i/beatSamples),phase=(i-beat*beatSamples)/sampleRate;
  const value=Math.sin(2*Math.PI*100*phase)*Math.exp(-40*phase)*(beat%2?weakBeat:1);
  wav.writeInt16LE(Math.round(28000*value),44+i*2);
 }
 return wav;
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage();
  await page.goto((process.env.FREQ_TEST_URL||'http://localhost:4173/freq/')+'#studio');
  for(const [bpm,accent] of [[140,.18],[70,1],[174,.25]]){
   await page.locator('#studio-audio').setInputFiles({name:'Pulse - '+bpm+'.wav',mimeType:'audio/wav',buffer:pulseTrack(bpm,accent)});
   await page.waitForFunction(title=>document.querySelector('#studio-title').value===title&&!document.querySelector('#studio-bpm').disabled,String(bpm));
   assert.equal(await page.locator('#studio-bpm').inputValue(),String(bpm),'Pulse at '+bpm+' BPM');
  }
  console.log('Passed accented 140 and 174 BPM and straight 70 BPM upload checks.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
