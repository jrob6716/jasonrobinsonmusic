/* Procedural visuals, local footage and bounded stock imports. */
(() => {
 const styles=[['rave-edit','Rave / neon tunnel'],['retro-vhs','Retro / VHS'],['studio-cut','Studio / editorial'],['night-drive','Night drive']];
 const library=[];const cache=new Map();
 const event=(el,name,action)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('Media took too long to load. Try an MP4/H.264 clip.')),15000);function finish(error){clearTimeout(timer);el.removeEventListener(name,ok);el.removeEventListener('error',bad);error?reject(error):resolve();}const ok=()=>finish(),bad=()=>finish(Error('This browser cannot decode this media file.'));el.addEventListener(name,ok,{once:true});el.addEventListener('error',bad,{once:true});action?.();});
 async function importFile(file,credit=null){if(library.length>=12)throw Error('Use up to 12 visual assets per session.');if(file.size>150*1024*1024||library.reduce((n,c)=>n+c.bytes,0)+file.size>500*1024*1024)throw Error('Limit each asset to 150 MB and the visual library to 500 MB.');const url=URL.createObjectURL(file);let media;try{if(file.type.startsWith('image/')){media=await createImageBitmap(file);const item={id:crypto.randomUUID(),kind:'image',name:file.name,url,media,width:media.width,height:media.height,duration:30,bytes:file.size,credit};library.push(item);return item;}media=document.createElement('video');media.preload='auto';media.muted=true;media.playsInline=true;await event(media,'loadeddata',()=>{media.src=url;media.load();});if(!Number.isFinite(media.duration)||media.duration<=0||media.duration>900)throw Error('Choose a video under 15 minutes.');const item={id:crypto.randomUUID(),kind:'video',name:file.name,url,width:media.videoWidth,height:media.videoHeight,duration:media.duration,bytes:file.size,credit};media.removeAttribute('src');media.load();library.push(item);return item;}catch(error){media?.close?.();if(media?.tagName==='VIDEO'){media.removeAttribute('src');media.load();}URL.revokeObjectURL(url);throw error;}}
 function remove(id){const i=library.findIndex(c=>c.id===id);if(i<0)return;const [c]=library.splice(i,1);c.media?.close?.();URL.revokeObjectURL(c.url);}
 const pixabayCache='freq-pixabay-search-v1';
 const day=24*60*60*1000;
 function pixabayURL(value){
  try{
   const url=new URL(value);
   if(url.protocol==='https:'&&!url.username&&!url.password&&['pixabay.com','www.pixabay.com','cdn.pixabay.com'].includes(url.hostname))return url.href;
  }catch{}
  return null;
 }
 async function searchPixabay(query,key){
  if(!key.trim())throw Error('Enter your Pixabay API key to search photos.');
  const term=query.trim().toLowerCase().slice(0,100),now=Date.now();
  let entries=[];
  try{entries=JSON.parse(localStorage.getItem(pixabayCache)||'[]').filter(row=>row.expires>now);}catch{}
  const cached=entries.find(row=>row.term===term)||cache.get('pixabay:'+term);
  if(cached?.expires>now)return cached.items.filter(item=>pixabayURL(item.url)&&pixabayURL(item.page));
  const params=new URLSearchParams({key:key.trim(),q:term,image_type:'photo',orientation:'vertical',safesearch:'true',per_page:'6'});
  let response;
  try{
   response=await fetch('https://pixabay.com/api/?'+params,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(20000)});
  }catch{throw Error('Could not reach Pixabay. Check your connection and try again.');}
  if(!response.ok){
   if(response.status===429)throw Error('Pixabay search limit reached. Try again later.');
   if([400,401,403].includes(response.status))throw Error('Pixabay rejected the request. Check your API key and keywords.');
   throw Error('Pixabay search failed ('+response.status+').');
  }
  const data=await response.json();
  const items=(data.hits||[]).map(hit=>({
   provider:'Pixabay',id:hit.id,kind:'image',creator:hit.user||'Pixabay contributor',
   url:pixabayURL(hit.largeImageURL)||pixabayURL(hit.webformatURL),page:pixabayURL(hit.pageURL)
  })).filter(item=>item.url&&item.page);
  const entry={term,expires:now+day,items};
  cache.set('pixabay:'+term,entry);
  try{localStorage.setItem(pixabayCache,JSON.stringify([...entries,entry]));}catch{}
  return items;
 }
 async function downloadStock(item){if(library.some(c=>c.credit?.provider===item.provider&&c.credit?.id===item.id&&c.credit?.kind===item.kind))return null;const response=await fetch(item.url,{credentials:'omit',signal:AbortSignal.timeout(45000)});if(!response.ok||!response.body)throw Error('Stock asset download failed.');const reader=response.body.getReader(),chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>150*1024*1024)throw Error('Stock asset exceeds 150 MB.');chunks.push(value);}}catch(error){await reader.cancel();throw error;}const type=item.kind==='image'?'image/jpeg':'video/mp4';return importFile(new File(chunks,`${item.provider.toLowerCase()}-${item.id}.${item.kind==='image'?'jpg':'mp4'}`,{type}),{provider:item.provider,id:item.id,kind:item.kind,creator:item.creator||item.provider+' contributor',page:item.page,license:'https://pixabay.com/service/license-summary/',retrieved:new Date().toISOString()});}
 async function prepare(plan){const media=[];try{for(const shot of plan){const asset=library[shot.index];if(asset.kind==='image'){media.push(asset.media);continue;}const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';video.loop=shot.loop;await event(video,'loadeddata',()=>{video.src=asset.url;video.load();});media.push(video);if(shot.sourceStart>.02)await event(video,'seeked',()=>{video.currentTime=shot.sourceStart;});}let active=-1,failure;return{frame(t){const index=t>=plan.at(-1).end?plan.length-1:Math.max(0,plan.findIndex(s=>t>=s.at&&t<s.end));if(index!==active){if(active>=0&&media[active].tagName==='VIDEO')media[active].pause();active=index;if(media[index].tagName==='VIDEO')media[index].play().catch(()=>{failure=Error('Footage playback failed during rendering. Try a different clip.');});}if(failure)throw failure;return media[index];},close(){for(const el of media)if(el.tagName==='VIDEO'){el.pause();el.removeAttribute('src');el.load();}}};}catch(error){for(const el of media)if(el.tagName==='VIDEO'){el.removeAttribute('src');el.load();}throw error;}}
 function cover(ctx,media,t){const width=media.videoWidth||media.width,height=media.videoHeight||media.height;if(!width||!height)return;const zoom=1.02+.015*Math.sin(t*.5),scale=Math.max(1080/width,1920/height)*zoom;ctx.drawImage(media,(1080-width*scale)/2,(1920-height*scale)/2,width*scale,height*scale);}
 function procedural(ctx,style,t,beat,variant){t+=variant*.7;ctx.fillStyle='#070912';ctx.fillRect(0,0,1080,1920);const phase=(t*beat/60)%1,pulse=Math.exp(-phase*7),cx=540+Math.sin(t*.4+variant)*100,cy=800;ctx.save();
 if(style==='rave-edit'){const colors=['#ff4d00','#00ceff','#d82bff'];ctx.translate(cx,cy);ctx.rotate(Math.sin(t*.15+variant)*.2);for(let i=18;i>0;i--){const z=(i+t*1.7)%19,scale=1/(z*.13+.1),w=250*scale,h=450*scale;ctx.strokeStyle=colors[(i+variant)%3];ctx.globalAlpha=Math.min(.75,scale*.35);ctx.lineWidth=2+pulse*3;ctx.strokeRect(-w,-h,w*2,h*2);}ctx.globalAlpha=.6;for(let i=0;i<12;i++){const angle=i*Math.PI/6+t*.08;ctx.strokeStyle=colors[i%3];ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(angle)*1700,Math.sin(angle)*1700);ctx.stroke();}}
 else if(style==='night-drive'){const gradient=ctx.createLinearGradient(0,0,0,1920);gradient.addColorStop(0,'#080b25');gradient.addColorStop(.5,'#321451');gradient.addColorStop(1,'#03040b');ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,1920);ctx.fillStyle='#ff4d76';ctx.beginPath();ctx.arc(540,690,150,0,Math.PI*2);ctx.fill();ctx.fillStyle='#060612';ctx.beginPath();ctx.moveTo(450,860);ctx.lineTo(630,860);ctx.lineTo(1080,1920);ctx.lineTo(0,1920);ctx.closePath();ctx.fill();for(let i=0;i<14;i++){const z=((i+t*3)%14)/14,y=860+z*z*1060;ctx.strokeStyle=i%2?'#00cfff':'#ba44ff';ctx.globalAlpha=z;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1080,y);ctx.stroke();const h=18+z*z*120;ctx.fillStyle='#ffeecc';ctx.fillRect(535-h*.06,y,h*.12,h);}ctx.globalAlpha=.6;for(let i=0;i<8;i++){const x=40+i*140;ctx.fillStyle='#17152a';ctx.fillRect(x,600-(i%3)*80,75,260+(i%3)*80);}}
 else if(style==='retro-vhs'){ctx.fillStyle='#141320';ctx.fillRect(0,0,1080,1920);for(let i=0;i<18;i++){const y=(i*140+t*55)%2100-90;ctx.strokeStyle=i%2?'#c638ff':'#00bde3';ctx.lineWidth=5;ctx.beginPath();for(let x=0;x<=1080;x+=15){const yy=y+Math.sin(x*.008+t*2+i)*70*(.5+pulse);x?ctx.lineTo(x,yy):ctx.moveTo(x,yy);}ctx.stroke();}for(let i=0;i<50;i++){const x=(i*137+variant*31)%1080,y=(i*359+t*27)%1920;ctx.fillStyle='#ffffff35';ctx.fillRect(x,y,2,2);}}
 else {ctx.translate(540,850);ctx.strokeStyle='#ff4d00';for(let i=0;i<8;i++){ctx.rotate(.12+t*.001);ctx.lineWidth=2;const size=130+i*65+pulse*18;ctx.strokeRect(-size,-size,size*2,size*2);}ctx.fillStyle='#f0efe9';for(let i=0;i<24;i++)ctx.fillRect(-450+i*38,450,10,-(30+Math.sin(t*3+i)*25+pulse*120));}ctx.restore();}
 function paint(ctx,{style,title,artist,t,duration,bins,level,media,hook,bpm,variant,drawText}){ctx.textBaseline='top';ctx.save();if(media){ctx.filter=style==='retro-vhs'?'saturate(.55) contrast(1.2)':style==='studio-cut'?'saturate(.45) contrast(1.05)':style==='night-drive'?'brightness(.65) saturate(.9)':'saturate(1.25) contrast(1.12)';cover(ctx,media,t+variant*.5);}else procedural(ctx,style,t,bpm,variant);ctx.restore();
 const shade=ctx.createLinearGradient(0,0,0,1920);shade.addColorStop(0,'#0009');shade.addColorStop(.4,'#0000');shade.addColorStop(1,'#000e');ctx.fillStyle=shade;ctx.fillRect(0,0,1080,1920);
 if(style==='retro-vhs'){ctx.fillStyle='#0003';for(let y=0;y<1920;y+=8)ctx.fillRect(0,y,1080,2);ctx.fillStyle='#ffffff08';ctx.fillRect(0,(t*90)%1920,1080,80);}
 const text=(s,x,y,w,size,color='#f0efe9')=>drawText(ctx,s,x,y,w,size,color);text(artist.toUpperCase(),88,184,900,48);text(style==='retro-vhs'?'PLAY ▷ / FREQ ARCHIVE':'INDEPENDENT SOUND / FREQ',88,248,900,24);const index=Math.floor(t/(60/bpm*4));if(index%3===1)text(hook,88,1110,900,60);text(title.toUpperCase(),88,1250,900,170);text(artist.toUpperCase(),88,1450,900,35);
 for(let i=0;i<36;i++){const value=bins?bins[Math.min(bins.length-1,Math.floor(2*(400**(i/35))))]/255:0;ctx.fillStyle=style==='night-drive'?'#00cfff':'#ff4d00';ctx.fillRect(88+i*25.1,1630-value*80,12,8+value*80);}ctx.fillStyle='#ffffff40';ctx.fillRect(88,1690,904,2);ctx.fillStyle='#ff4d00';ctx.fillRect(88,1690,904*Math.min(1,t/duration),4);text('DISCOVER YOUR NEXT FREQUENCY.',88,1740,900,26);ctx.textBaseline='top';}
 window.FreqVisuals={styles,library,importFile,remove,searchPixabay,downloadStock,prepare,paint};
})();
