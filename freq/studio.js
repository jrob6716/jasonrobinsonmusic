/* Local-only creative studio. No source files leave the browser. */
(() => {
'use strict';
const state={audio:null,art:null,audioURL:null,artURL:null,results:[],busy:false,analysis:null,settings:{},release:null};
const artStyles=[['after-hours','After Hours'],['signal-orange','Signal Orange'],['type-in-motion','Type in Motion']];
const styles=[...artStyles,...FreqVisuals.styles];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tick=()=>new Promise(r=>setTimeout(r,0));
const time=s=>`${Math.floor(s/60)}:${(s%60).toFixed(2).padStart(5,'0')}`;
let root,wave;
function status(message){const el=root?.querySelector('#studio-status');if(el)el.textContent=message;}
function results(){const el=root?.querySelector('#studio-results');if(!el)return;el.innerHTML=(state.results.length?'<div class="result-toolbar"><button class="secondary" id="clear-results">Clear session exports</button></div>':'')+state.results.map((r,i)=>`<article><h3>${esc(r.name)}</h3><video controls playsinline preload="metadata" src="${r.url}"></video><a class="primary" href="${r.url}" download="${esc(r.filename)}">Download ${r.ext.toUpperCase()} ↗</a><p class="note">${r.duration.toFixed(2)} seconds / 1080 × 1920</p><label>Caption / editable<textarea rows="7" data-result-caption="${i}">${esc(r.caption||'')}</textarea></label><div class="studio-actions"><button class="secondary" data-copy-result="${i}">Copy caption</button><button class="primary" data-plan-result="${i}">Add to calendar</button></div><a class="text-button" href="${r.reportURL}" download="${esc(r.filename)}.json">Download edit plan + sources ↗</a></article>`).join('');}
function lock(value){state.busy=value;root?.querySelectorAll('input,select,button').forEach(el=>el.disabled=el.id==='studio-cancel'?false:value);}
function unmount(){wave?.destroy();wave=null;root=null;}
function mount(el,release){unmount();root=el;state.release=release;const saved=(key,fallback)=>esc(state.settings[key]??fallback);el.innerHTML=`<section class="panel"><div class="panel-head"><h2>ONE TRACK. MORE POSSIBILITIES.</h2><span>ORGANIC CONTENT ENGINE</span></div><p class="muted">Start with automatic visuals, find Pixabay or Unsplash photos, or add your own clips. Generate different edits, review captions, and plan your rollout. Audio and rendering stay on this device.</p><div class="studio-fields"><label>Track title<input id="studio-title" maxlength="60" value="${saved('studio-title','')}" required></label><label>Artist<input id="studio-artist" maxlength="40" value="${saved('studio-artist','')}" required></label><label>Audio / WAV or MP3<input id="studio-audio" type="file" accept="audio/*"></label><label>Artwork / optional for new visual styles<input id="studio-art" type="file" accept="image/jpeg,image/png,image/webp"></label></div><div class="studio-source"><audio id="studio-listen" hidden src="${state.audioURL||''}"></audio><img id="studio-art-preview" ${state.artURL?'':'hidden'} src="${state.artURL||''}" alt="Selected release artwork"></div><div id="studio-waveform" class="studio-waveform"></div><details id="wave-precision" class="wave-precision"><summary>Fine timing / seconds</summary><div class="studio-fields"><label>Selection start / seconds<input id="studio-start" type="number" min="0" step="0.01" value="${saved('studio-start',state.analysis?.start??0)}"></label><label>Selection length / seconds<input id="studio-duration" type="number" min="5" max="30" step="0.01" value="${saved('studio-duration',state.analysis?.duration??15)}"></label></div></details><div class="visual-library"><div class="studio-fields"><label>Visual source<select id="studio-source"><option value="automatic">Automatic procedural visuals / no API key</option><option value="library">My visual library / stock or uploaded clips</option></select></label><label>Add your own videos or photos<input id="studio-clips" type="file" accept="video/*,image/jpeg,image/png,image/webp" multiple></label></div><details id="stock-search"><summary>Find photos on Pixabay</summary><p class="muted">Use your own <a id="stock-docs" href="https://pixabay.com/api/docs/" target="_blank" rel="noopener noreferrer">Pixabay API key</a>. Your key stays in this page session and goes only to Pixabay.</p><div class="studio-fields"><label>API key<input id="stock-key" type="password" autocomplete="off"></label><label>Visual search keywords<input id="stock-query" maxlength="100" value="neon lights abstract"></label></div><button id="stock-auto" class="secondary" type="button">Find &amp; add up to 3 photos ↗</button><p class="note"><a id="stock-credit" href="https://pixabay.com" target="_blank" rel="noopener noreferrer">Pixabay</a>. Contributor and source links are retained below and in the edit-plan download. Review assets and the <a id="stock-license" href="https://pixabay.com/service/license-summary/" target="_blank" rel="noopener noreferrer">Pixabay license</a> before publishing.</p></details><details id="unsplash-search"><summary>Find photos on Unsplash</summary><label>Search Unsplash photos<input id="unsplash-query" maxlength="100" placeholder="Neon club lights"></label><button type="button" id="unsplash-find" class="secondary">Search photos</button><p id="unsplash-status" role="status"></p><div id="unsplash-results" class="asset-grid"></div></details><div id="visual-assets"></div></div><div class="studio-fields"><label>Editing tempo / BPM<input id="studio-bpm" type="number" min="60" max="220" step="1" value="${saved('studio-bpm','')}"></label><label>Visual style<select id="studio-style">${styles.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}<option value="all">All three artwork styles</option><option value="footage-batch">Rave + retro + night drive</option></select></label><label>Variations per style<select id="studio-variations"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label><label>Release wording<select id="studio-availability"><option value="neutral">Neutral / no availability claim</option><option value="coming-soon">Coming soon</option><option value="out-now">Out now</option></select></label></div><p class="note">Up to six videos per batch. Tempo is editable; cuts follow an estimated beat grid, not verified drops or vocal phrases. Visuals are generated with motion graphics, not generative AI.</p><div class="studio-actions"><button class="primary" id="studio-analyze">Find promo section ↗</button><button class="primary" id="studio-generate">Generate video ↗</button><button class="secondary" id="studio-cancel" hidden>Cancel render</button></div><p id="studio-status" role="status" aria-live="polite" class="muted">${state.audio?'Track loaded. Analyze it or set a section manually.':'Select an audio file to begin. Automatic visuals need no extra assets.'}</p><progress id="studio-progress" max="100" value="0" hidden aria-label="Video rendering progress"></progress><p class="note">Keep this tab visible while rendering. Each video takes approximately its clip length. Downloads use MP4 where supported, otherwise WebM. Download your videos before refreshing; rendering assets and exports stay in this page session.</p></section><section id="studio-results" class="studio-results" aria-label="Generated videos"></section>`;
 for(const id of ['studio-source','studio-style','studio-variations','studio-availability']){const input=el.querySelector('#'+id);input.value=state.settings[id]??(id==='studio-style'?'rave-edit':input.value);}
 el.addEventListener('change',e=>{if(e.target.id==='studio-bpm'&&Number.isFinite(e.target.valueAsNumber))e.target.value=Math.round(e.target.valueAsNumber);if(e.target.id?.startsWith('studio-')&&e.target.type!=='file')state.settings[e.target.id]=e.target.value;if(['studio-start','studio-duration'].includes(e.target.id))syncWave();});
 el.addEventListener('input',e=>{if(e.target.dataset.resultCaption!==undefined)state.results[Number(e.target.dataset.resultCaption)].caption=e.target.value;if(e.target.id?.startsWith('studio-')&&e.target.type!=='file')state.settings[e.target.id]=e.target.value;if(['studio-start','studio-duration'].includes(e.target.id))syncWave();});
 el.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='clear-results'){for(const r of state.results){URL.revokeObjectURL(r.url);URL.revokeObjectURL(r.reportURL);}state.results=[];results();status('Session exports cleared. Downloaded files and calendar plans are unchanged.');}if(b.dataset.removeAsset){FreqVisuals.remove(b.dataset.removeAsset);assetList();}if(b.dataset.planResult!==undefined){const result=state.results[Number(b.dataset.planResult)];const saved=FreqCampaign.add(result);status(saved?'Added to your content calendar. Choose its date and platform in Content calendar.':'Added for this session, but browser storage is unavailable. Export the calendar to keep the plan.');}if(b.dataset.copyResult!==undefined){try{await navigator.clipboard.writeText(state.results[Number(b.dataset.copyResult)].caption);status('Caption copied.');}catch{status('Select and copy the caption text.');}}});
 bindAudioDrop(el.querySelector('#studio-waveform'));el.querySelector('#studio-audio').addEventListener('change',e=>loadAudio(e.target.files[0]));el.querySelector('#studio-art').addEventListener('change',loadArt);el.querySelector('#studio-clips').addEventListener('change',loadClips);bindUnsplash(el);el.querySelector('#stock-auto').onclick=autoStock;el.querySelector('#studio-analyze').onclick=analyze;el.querySelector('#studio-generate').onclick=generate;el.querySelector('#studio-cancel').onclick=()=>{state.cancelled=true;state.abortRender?.();};
 wave=FreqWaveform.mount(el.querySelector('#studio-waveform'),{player:el.querySelector('#studio-listen'),isBusy:()=>state.busy,onChange:selection=>{for(const [id,value]of [['studio-start',selection.start],['studio-duration',selection.duration]]){el.querySelector('#'+id).value=value;state.settings[id]=value;}},onPlaySelection:()=>{state.previewEnd=null;}});if(state.audio)state.wavePeaks=wave.load(state.audio,{start:Number(el.querySelector('#studio-start').value),duration:Number(el.querySelector('#studio-duration').value)},state.wavePeaks);assetList();results();}
function syncWave(){wave?.sync({start:Number(root.querySelector('#studio-start').value),duration:Number(root.querySelector('#studio-duration').value)});}
function unsplashCredit(credit){
 const link=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
 return `<small>Photo by ${link(credit.profile,credit.creator)} on ${link(FreqUnsplash.home,'Unsplash')}</small>`;
}
function bindUnsplash(el){
 const query=el.querySelector('#unsplash-query'),results=el.querySelector('#unsplash-results'),note=el.querySelector('#unsplash-status');
 let photos=[];
 async function search(){
  if(state.busy||!query.value.trim()){if(!state.busy)note.textContent='Enter search keywords.';return;}
  lock(true);results.replaceChildren();photos=[];note.textContent='Searching Unsplash…';
  try{
   photos=await FreqUnsplash.search(query.value.trim());
   results.innerHTML=photos.map((p,i)=>`<article><img src="${esc(p.thumb)}" alt="${esc(p.description||'Unsplash photo')}">${unsplashCredit(p)}<button type="button" class="text-button" data-unsplash="${i}">Add to edit</button></article>`).join('');
   note.textContent=photos.length?'Choose a photo for your edit.':'No photos found. Try different keywords.';
  }catch(error){note.textContent=error.message;}finally{lock(false);}
 }
 el.querySelector('#unsplash-find').onclick=search;
 query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search();}};
 results.onclick=async e=>{
  const button=e.target.closest('[data-unsplash]');
  if(!button||state.busy)return;
  lock(true);
  try{
   await FreqUnsplash.add(photos[Number(button.dataset.unsplash)]);
   assetList();el.querySelector('#studio-source').value='library';state.settings['studio-source']='library';
   note.textContent='Photo added to your visual library.';
  }catch(error){note.textContent=error.message;}finally{lock(false);}
 };
}
function assetList(){const el=root.querySelector('#visual-assets');if(!el)return;el.innerHTML=FreqVisuals.library.length?`<p class="eyebrow">Visual library / ${FreqVisuals.library.length} assets</p><div class="asset-grid">${FreqVisuals.library.map(c=>`<article>${c.kind==='image'?`<img src="${esc(c.url)}" alt="${esc(c.name)}">`:`<video controls muted playsinline preload="metadata" src="${esc(c.url)}"></video>`}<p>${esc(c.name)}</p><small>${c.kind==='video'?time(c.duration):'Photo / motion crop'}</small>${c.credit?.provider==='Unsplash'?unsplashCredit(c.credit):c.credit?`<a href="${esc(c.credit.page)}" target="_blank" rel="noopener noreferrer">${esc(c.credit.creator)} / ${esc(c.credit.provider)} ↗</a>`:'<small>Your uploaded asset</small>'}<button class="text-button" data-remove-asset="${c.id}">Remove</button></article>`).join('')}</div>`:'<p class="note">No visual assets added. Automatic visuals work immediately without stock footage or uploads.</p>';}
async function loadClips(e){const files=[...e.target.files];if(!files.length)return;lock(true);let count=0,failures=[];try{for(const file of files){status(`Loading ${file.name}…`);try{await FreqVisuals.importFile(file);count++;}catch(error){failures.push(`${file.name}: ${error.message}`);}}assetList();if(count){root.querySelector('#studio-source').value='library';state.settings['studio-source']='library';}status(`${count} visual asset(s) added.${failures.length?' '+failures.join(' '):' Ready for editing.'}`);}finally{lock(false);e.target.value='';}}
async function autoStock(){const key=root.querySelector('#stock-key').value,query=root.querySelector('#stock-query').value.trim();if(!query){status('Enter visual search keywords.');return;}lock(true);let count=0;try{status('Searching Pixabay for photos…');const candidates=await FreqVisuals.searchPixabay(query,key);if(!candidates.length)throw Error('No matching assets found. Try broader visual keywords.');for(const item of candidates){if(count>=3||FreqVisuals.library.length>=12)break;status(`Importing stock visuals / ${count+1} of up to 3…`);if(await FreqVisuals.downloadStock(item))count++;}assetList();if(count){root.querySelector('#studio-source').value='library';state.settings['studio-source']='library';}status(count?`${count} stock visual(s) added. Review the visuals and source credits, then generate your edits.`:'These assets are already in your library. Try a different search.');}catch(error){assetList();status(`${count?count+' asset(s) added. ':''}${error.message}`);}finally{lock(false);}}
async function trackDetails(file){
 const stem=file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim();
 const parts=stem.match(/^(.+?)\s+[-–—]\s+(.+)$/);
 const rawTitle=parts?parts[2]:stem;
 // Treat a trailing uppercase MASTER as an export suffix on an untagged filename.
 const filenameTitle=rawTitle.replace(/\s+MASTER$/,'').trim();
 let tags={};
 try{
  const {parseBlob}=await import('./vendor/audio-tags.js');
  tags=(await parseBlob(file,{skipCovers:true,duration:false})).common;
 }catch{/* Untagged and unreadable metadata still allow filename-based editing. */}
 return {title:tags.title?.trim()||filenameTitle,artist:tags.artist?.trim()||parts?.[1].trim()||''};
}
function bindAudioDrop(zone){
 let depth=0;
 const hasFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
 zone.addEventListener('dragenter',e=>{
  if(!hasFiles(e))return;
  e.preventDefault();
  depth++;
  zone.classList.toggle('track-dragging',!state.busy);
 });
 zone.addEventListener('dragover',e=>{
  if(!hasFiles(e))return;
  e.preventDefault();
  e.dataTransfer.dropEffect=state.busy?'none':'copy';
 });
 zone.addEventListener('dragleave',()=>{
  depth=Math.max(0,depth-1);
  if(!depth)zone.classList.remove('track-dragging');
 });
 zone.addEventListener('drop',async e=>{
  e.preventDefault();
  depth=0;
  zone.classList.remove('track-dragging');
  if(state.busy)return;
  const files=e.dataTransfer.files;
  if(!files.length)return;
  if(files.length!==1){status('Drop one audio track at a time.');return;}
  const file=files[0];
  if(file.type&&!file.type.startsWith('audio/')&&!/\.(wav|wave|mp3|m4a|aif|aiff|flac|ogg|opus|aac|weba|webm|mp4)$/i.test(file.name)){
   status('Drop an audio track, such as a WAV or MP3 file.');return;
  }
  if(await loadAudio(file)){
   const picked=new DataTransfer();
   picked.items.add(file);
   root.querySelector('#studio-audio').files=picked.files;
  }
 });
}
async function loadAudio(f){if(!f||state.busy)return;if(f.size>150*1024*1024){status('Please choose an audio file smaller than 150 MB.');return;}lock(true);status('Decoding audio on this device…');let context;try{context=new AudioContext();const audio=await context.decodeAudioData(await f.arrayBuffer());if(audio.duration<5||audio.duration>900)throw Error('Please choose a track between 5 seconds and 15 minutes.');status('Analyzing track tempo…');
 const rhythm=await measureRhythm(audio);
 const details=await trackDetails(f);
 state.rhythm=rhythm;
 const tempoField=root.querySelector('#studio-bpm');
 tempoField.value=rhythm.bpm??'';
 state.settings['studio-bpm']=tempoField.value;
 for(const [name,value] of Object.entries(details)){
  const field=root.querySelector('#studio-'+name);
  field.value=value.slice(0,field.maxLength);
  state.settings[field.id]=field.value;
 }
 state.audio=audio;state.analysis=null;delete state.settings['studio-start'];delete state.settings['studio-duration'];root.querySelector('#studio-start').value=0;root.querySelector('#studio-duration').value=Math.min(15,audio.duration);if(state.audioURL)URL.revokeObjectURL(state.audioURL);state.audioURL=URL.createObjectURL(f);const player=root.querySelector('#studio-listen');player.src=state.audioURL;player.hidden=true;state.wavePeaks=wave.load(audio,{start:0,duration:Math.min(15,audio.duration)});state.settings['studio-start']=0;state.settings['studio-duration']=Math.min(15,audio.duration);status(`Track loaded / ${time(audio.duration)}. ${rhythm.bpm?'Estimated '+tempoField.value+' BPM.':'No clear beat detected. Enter the editing BPM manually.'} ${details.artist?'Find a promo section or set your own.':'Enter the artist name before generating an edit.'}`);return true;}catch(error){status(`Could not load audio: ${error.message}`);}finally{await context?.close();lock(false);}}
async function loadArt(e){const f=e.target.files[0];if(!f)return;if(f.size>20*1024*1024){status('Please choose artwork smaller than 20 MB.');return;}try{const image=await createImageBitmap(f);if(state.artURL)URL.revokeObjectURL(state.artURL);state.art?.close();state.art=image;state.artURL=URL.createObjectURL(f);const img=root.querySelector('#studio-art-preview');img.src=state.artURL;img.hidden=false;status('Artwork ready.');}catch{status('Could not read this image. Please use a JPG, PNG, or WebP.');}}
async function measureRhythm(audio){
 const hop=Math.round(audio.sampleRate/100),framesPerSecond=audio.sampleRate/hop;
 const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i));
 const n=Math.ceil(audio.length/hop),energy=new Float32Array(n),onsets=new Float32Array(n);
 let onsetPower=0,energyPower=0;
 for(let i=0;i<n;i++){
  let power=0,count=0;
  for(let sample=i*hop;sample<Math.min(audio.length,(i+1)*hop);sample+=4){
   for(const channel of channels)power+=channel[sample]**2;
   count+=channels.length;
  }
  energy[i]=Math.sqrt(power/count);
  energyPower+=energy[i]**2;
  if(i)onsets[i]=Math.max(0,energy[i]-energy[i-1]);
  onsetPower+=onsets[i]**2;
  if(i%4000===0)await tick();
 }
 let bpm=null;
 if(onsetPower>energyPower*.0004){
  const beatsPerMinute=60*framesPerSecond;
  const min=Math.floor(beatsPerMinute/220),max=Math.ceil(beatsPerMinute/60);
  const scores=new Float64Array(max+2);
  let best=0;
  for(let lag=min-1;lag<=max+1;lag++){
   for(let i=lag;i<n;i++)scores[lag]+=onsets[i]*onsets[i-lag];
   if(lag>=min&&lag<=max)best=Math.max(best,scores[lag]);
  }
  // Prefer the first strong repeating pulse over an equally strong half-time echo.
  for(let lag=min;best>onsetPower*.12&&lag<=max;lag++){
   const left=scores[lag-1],peak=scores[lag],right=scores[lag+1];
   if(peak<best*.9||peak<left||peak<=right)continue;
   const offset=.5*(left-right)/(left-2*peak+right);
   const period=lag+offset;
   let tempo=beatsPerMinute/period;
   if(tempo<96){
    // Alternating accents can make every second beat the strongest repeat.
    // Require a distinct peak halfway between accents before counting both.
    const half=Math.round(period/2);
    let midpoint=half;
    for(let t=half-1;t<=half+1;t++)if(scores[t]>scores[midpoint])midpoint=t;
    const pulse=scores[midpoint];
    const background=(scores[midpoint-3]+scores[midpoint+3])/2;
    if(pulse>=peak*.18&&pulse-background>=peak*.08&&
       pulse>=scores[midpoint-1]&&pulse>=scores[midpoint+1])tempo*=2;
   }
   bpm=Math.round(Math.max(60,Math.min(220,tempo)));
   break;
  }
 }
 return {energy,onsets,bpm};
}
async function analyze(){if(!state.audio){status('Choose an audio file first.');return;}lock(true);status('Finding energetic sections…');try{await tick();const a=state.audio,{energy,onsets}=state.rhythm,n=energy.length;
 const bpm=Number(root.querySelector('#studio-bpm').value);
 const hasTempo=bpm>=60&&bpm<=220;
 const bestLag=hasTempo?6000/bpm:42;
 const duration=Math.min(30,Math.max(5,hasTempo?32*60/bpm:15),a.duration);let bestStart=0,score=-Infinity;const prefix=new Float64Array(n+1);for(let i=0;i<n;i++)prefix[i+1]=prefix[i]+energy[i];const avg=(lo,hi)=>(prefix[Math.min(n,hi)]-prefix[Math.max(0,lo)])/Math.max(1,Math.min(n,hi)-Math.max(0,lo));const margin=a.duration>60?10:0;for(let s=margin;s+duration<=a.duration-margin;s+=.25){let i=Math.floor(s*100),end=Math.floor((s+duration)*100),level=avg(i,end),lift=level-avg(Math.max(0,i-300),i);const value=level+.5*Math.max(0,lift);if(value>score){score=value;bestStart=s;}}
 // Snap near the highest transient within a half-beat neighborhood.
 let near=Math.round(bestStart*100),peak=near;for(let i=Math.max(0,near-Math.floor(bestLag/2));i<Math.min(n,near+Math.floor(bestLag/2));i++)if(onsets[i]>onsets[peak])peak=i;bestStart=Math.max(0,Math.min(peak/100,a.duration-duration));state.analysis={start:+bestStart.toFixed(2),duration:+duration.toFixed(2),bpm};root.querySelector('#studio-start').value=state.analysis.start;root.querySelector('#studio-duration').value=state.analysis.duration;state.settings['studio-start']=state.analysis.start;state.settings['studio-duration']=state.analysis.duration;syncWave();status(`Suggested: ${time(bestStart)}–${time(bestStart+duration)}${hasTempo?' / '+bpm+' BPM':''}. Listen and adjust before generating.`);
 }catch(error){status(`Analysis failed: ${error.message}. You can still choose a section manually.`);}finally{lock(false);}}
function section(){if(!state.audio)throw Error('Choose an audio file first.');const start=Number(root.querySelector('#studio-start').value),duration=Number(root.querySelector('#studio-duration').value);if(!Number.isFinite(start)||!Number.isFinite(duration)||start<0||duration<5||duration>30||start+duration>state.audio.duration+.001)throw Error('Choose a valid section within the track, between 5 and 30 seconds.');return{start,duration};}
async function preview(){try{const s=section(),player=root.querySelector('#studio-listen');state.previewEnd=s.start+s.duration;player.currentTime=s.start;await player.play();status(`Playing ${time(s.start)}–${time(s.start+s.duration)}.`);}catch(error){status(error.message);}}
function fitted(ctx,text,x,y,maxWidth,size,color,bold=true){ctx.fillStyle=color;ctx.font=`${bold?'':'500 '}${size}px ${bold?'"Bebas Neue"':'Roboto'},sans-serif`;while(ctx.measureText(text).width>maxWidth&&size>16){size-=2;ctx.font=`${bold?'':'500 '}${size}px ${bold?'"Bebas Neue"':'Roboto'},sans-serif`;}ctx.fillText(text,x,y);}
function paint(ctx,style,title,artist,t,duration,bins,level){const orange='#ff4d00',paper='#f0efe9',ink='#0a0a0a',fg=style==='signal-orange'?ink:paper;ctx.fillStyle=style==='signal-orange'?orange:ink;ctx.fillRect(0,0,1080,1920);ctx.textBaseline='top';
 if(style==='after-hours'){ctx.save();ctx.globalAlpha=.3;ctx.filter='blur(25px)';ctx.drawImage(state.art,-420,0,1920,1920);ctx.restore();}
 const label=(s,x,y,size=20,color=fg)=>fitted(ctx,s,x,y,900,size,color,false);const line=(y,color=fg)=>{ctx.fillStyle=color;ctx.fillRect(88,y,904,2);};fitted(ctx,artist.toUpperCase(),88,184,904,42,fg);label('ORIGINAL SOUND / INDEPENDENT MUSIC',88,250,16);line(314);
 if(style==='after-hours'){const side=840+level*12;ctx.drawImage(state.art,540-side/2,840-side/2,side,side);fitted(ctx,title.toUpperCase(),88,1300,900,180,paper);}
 if(style==='signal-orange'){for(const [i,s]of ['TURN IT','ALL THE','WAY UP.'].entries())fitted(ctx,s,88,380+i*180,900,160,ink);ctx.drawImage(state.art,88,1040,300,300);fitted(ctx,artist.toUpperCase(),440,1050,500,34,ink);fitted(ctx,title.toUpperCase(),440,1110,500,60,ink);label('FEEL THE SIGNAL.',440,1220,20);ctx.beginPath();ctx.arc(900,1310,20+level*20,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();}
 if(style==='type-in-motion'){label('THE FREQUENCY',88,384,28,orange);fitted(ctx,'IS RISING.',88,434,904,110,paper);for(let y=684;y<1270;y+=12)line(y,'#242424');const offset=Math.sin(t*2*Math.PI*(state.analysis?.bpm||144)/60)*level*12;fitted(ctx,title.toUpperCase(),88+offset,730,880,208,orange);fitted(ctx,title.toUpperCase(),88-offset,968,880,208,paper);ctx.drawImage(state.art,812,1390,180,180);fitted(ctx,artist.toUpperCase(),88,1416,680,36,paper);label('BUILT FOR THE AFTER HOURS.',88,1488,20);}
 for(let i=0;i<36;i++){const value=bins?bins[Math.min(bins.length-1,Math.floor(2*(400**(i/35))))]/255:0;const h=8+value*100;ctx.fillStyle=style==='signal-orange'?ink:orange;ctx.fillRect(88+i*25.1,1632-h,14,h);}
 line(1670);ctx.fillStyle=style==='signal-orange'?ink:orange;ctx.fillRect(88,1668,904*Math.min(1,t/duration),4);label(`${title.toUpperCase()} / ${artist.toUpperCase()}`,88,1710,20);label('DISCOVER YOUR NEXT FREQUENCY.',88,1758,16);label('FREQ / CREATIVE STUDIO',88,1820,14);
}
function encoding(){const options=[['video/mp4;codecs=avc1.420028,mp4a.40.2','mp4'],['video/mp4','mp4'],['video/webm;codecs=vp9,opus','webm'],['video/webm;codecs=vp8,opus','webm'],['video/webm','webm']];return options.find(([mime])=>MediaRecorder.isTypeSupported(mime));}
async function record(style,title,artist,s,options={}){const choice=encoding();if(!choice)throw Error('This browser has no supported video encoder. Please use an up-to-date Chrome or Safari.');const [mime,ext]=choice,context=new AudioContext({sampleRate:48000}),canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;const ctx=canvas.getContext('2d',{alpha:false}),stream=canvas.captureStream(30),dest=context.createMediaStreamDestination(),source=context.createBufferSource(),analyser=context.createAnalyser(),gain=context.createGain();source.buffer=state.audio;analyser.fftSize=2048;source.connect(analyser);analyser.connect(gain);gain.connect(dest);dest.stream.getAudioTracks().forEach(track=>stream.addTrack(track));const bins=new Uint8Array(analyser.frequencyBinCount),chunks=[];let visualController;const isVisual=FreqVisuals.styles.some(([id])=>id===style);const plan=isVisual&&options.source==='library'?FreqCreative.buildCuts({clips:FreqVisuals.library,start:s.start,duration:s.duration,bpm:options.bpm,beatsPerCut:style==='rave-edit'?2:style==='retro-vhs'?4:8,anchor:state.analysis?.start??s.start,seed:`${title}-${style}-${options.variant}`}):[];const paintFrame=(t,level)=>{if(isVisual)FreqVisuals.paint(ctx,{style,title,artist,t,duration:s.duration,bins,level,media:visualController?.frame(t),hook:options.draft.hook,bpm:options.bpm,variant:options.variant,drawText:fitted});else paint(ctx,style,title,artist,t,s.duration,bins,level);};let recorder,raf,timer,interrupted=false,renderError;const visibility=()=>{if(document.hidden){interrupted=true;if(recorder?.state==='recording')recorder.stop();}};document.addEventListener('visibilitychange',visibility);
 state.abortRender=()=>{renderError=Error('Rendering cancelled. Completed exports remain available.');if(recorder&&recorder.state!=='inactive')recorder.stop();};try{if(plan.length)visualController=await FreqVisuals.prepare(plan);if(state.cancelled)throw Error('Rendering cancelled. Completed exports remain available.');if(document.hidden)throw Error('Keep the studio tab visible while rendering.');await context.resume();paintFrame(0,0);recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000,audioBitsPerSecond:192000});const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>reject(Error('The browser encoder failed. Try a shorter clip or another browser.'));recorder.onstop=resolve;});recorder.start(250);const began=context.currentTime;gain.gain.setValueAtTime(0,began);gain.gain.linearRampToValueAtTime(1,began+.012);gain.gain.setValueAtTime(1,began+s.duration-.12);gain.gain.linearRampToValueAtTime(0,began+s.duration);source.start(began,s.start,s.duration);
 const draw=()=>{const t=context.currentTime-began;analyser.getByteFrequencyData(bins);let level=0;for(let i=1;i<12;i++)level+=bins[i]/255;level/=11;try{paintFrame(t,level);}catch(error){renderError=error;if(recorder.state!=='inactive')recorder.stop();return;}root.querySelector('#studio-progress').value=Math.min(100,t/s.duration*100);raf=requestAnimationFrame(draw);};draw();timer=setTimeout(()=>{if(recorder.state!=='inactive')recorder.stop();},(s.duration+15)*1000);source.onended=()=>{cancelAnimationFrame(raf);if(recorder.state!=='inactive')recorder.stop();};await done;if(renderError)throw renderError;if(interrupted)throw Error('Rendering stopped because the tab was hidden. Keep the studio visible and try again.');const blob=new Blob(chunks,{type:mime});if(blob.size<1000)throw Error('The video was empty. Please try again.');const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'release';const filename=`${slug}-${style}-v${options.variant||1}.${ext}`,name=styles.find(([id])=>id===style)[1]+` / variation ${options.variant||1}`;const credits=[...new Set(plan.map(shot=>FreqVisuals.library[shot.index].credit).filter(c=>c?.provider==='Unsplash').map(c=>'Photo by '+c.creator+' on Unsplash: '+c.profile))];
 const caption=[options.draft.caption,...credits].join('\n');
 const report={title,artist,style,variation:options.variant,source:options.source,start:s.start,duration:s.duration,estimated_bpm:options.bpm,cuts:plan.map(shot=>({...shot,asset:FreqVisuals.library[shot.index].name})),sources:plan.length?[...new Set(plan.map(x=>x.index))].map(i=>({name:FreqVisuals.library[i].name,credit:FreqVisuals.library[i].credit})):[],hook:options.draft.hook,caption,notes:'Estimated beat grid. Locally generated motion graphics or user-selected stock/uploaded assets. Copy uses templates, not an external AI model.'};return{name,title,artist,url:URL.createObjectURL(blob),filename,ext,duration:s.duration,caption,reportURL:URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))};
 }finally{visualController?.close();document.removeEventListener('visibilitychange',visibility);clearTimeout(timer);cancelAnimationFrame(raf);source.onended=null;try{source.stop();}catch{}if(recorder&&recorder.state!=='inactive')recorder.stop();stream.getTracks().forEach(t=>t.stop());await context.close();}}
async function generate(){try{if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('Video generation is not supported in this browser. Please use current Chrome or Safari.');const s=section(),title=root.querySelector('#studio-title').value.trim(),artist=root.querySelector('#studio-artist').value.trim(),bpm=Number(root.querySelector('#studio-bpm').value),source=root.querySelector('#studio-source').value,variations=Number(root.querySelector('#studio-variations').value);if(!title||!artist)throw Error('Enter a track title and artist.');if(!Number.isInteger(bpm)||bpm<60||bpm>220)throw Error('Choose an editing tempo between 60 and 220 BPM.');if(document.hidden)throw Error('Keep this tab visible while generating.');const selected=root.querySelector('#studio-style').value,queue=selected==='all'?artStyles.map(([id])=>id):selected==='footage-batch'?['rave-edit','retro-vhs','night-drive']:[selected];if(queue.some(id=>artStyles.some(([art])=>art===id))&&!state.art)throw Error('Choose your release artwork first for artwork styles.');if(source==='library'&&queue.some(id=>FreqVisuals.styles.some(([v])=>v===id))&&!FreqVisuals.library.length)throw Error('Add stock visuals or your own clips, or choose Automatic procedural visuals.');if(variations>1&&queue.some(id=>artStyles.some(([a])=>a===id)))throw Error('Artwork templates have one variation each. Choose a new visual style to generate multiple variations.');if(queue.length*variations>6)throw Error('Generate up to six videos per batch. Reduce the variations per style.');lock(true);state.cancelled=false;root.querySelector('#studio-cancel').hidden=false;state.previewEnd=null;root.querySelector('#studio-listen').pause();root.querySelectorAll('#visual-assets video').forEach(v=>v.pause());await document.fonts.ready;const availability=root.querySelector('#studio-availability').value,link=state.release?.published?`${location.origin}/freq/release/?r=${encodeURIComponent(state.release.slug)}`:'';root.querySelector('#studio-progress').hidden=false;for(const style of queue){const drafts=FreqCreative.drafts({title,artist,style,availability,link});for(let variant=1;variant<=variations;variant++){if(state.cancelled)throw Error('Rendering cancelled. Completed exports remain available.');status(`Rendering ${styles.find(([id])=>id===style)[1]} / variation ${variant}… Keep this tab visible.`);state.results.push(await record(style,title,artist,s,{source,bpm,variant,draft:drafts[(variant-1)%drafts.length]}));results();}}status('Your videos and caption drafts are ready. Review and download them, or add them to your content calendar.');}catch(error){status(error.message);}finally{state.abortRender=null;lock(false);const cancel=root?.querySelector('#studio-cancel');if(cancel)cancel.hidden=true;const progress=root?.querySelector('#studio-progress');if(progress)progress.hidden=true;}}
document.addEventListener('click',e=>{if(state.busy&&e.target.closest('[data-view],[data-go],#new-release')){e.preventDefault();e.stopImmediatePropagation();status('Please wait for the current operation to finish.');}},true);
window.addEventListener('beforeunload',e=>{if(state.busy){e.preventDefault();e.returnValue='';}});
window.FreqStudio={mount,unmount,get busy(){return state.busy;}};
})();
