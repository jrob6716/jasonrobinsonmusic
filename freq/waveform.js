/* Local waveform editor: overview, zoom, scrub and accessible selection handles. */
(() => {
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 const clock=n=>`${Math.floor(Math.max(0,n)/60)}:${(Math.max(0,n)%60).toFixed(2).padStart(5,'0')}`;
 function mount(host,{player,onChange,onPlaySelection,isBusy}){
  host.innerHTML=`<div class="wave-heading"><div><p class="eyebrow">Find your moment</p><h3>SELECT YOUR SOUND.</h3></div><span id="wave-track-length">No track loaded</span></div><div class="wave-toolbar"><div class="wave-modes" role="group" aria-label="Waveform interaction"><button id="wave-scrub" type="button" aria-pressed="true">Scrub</button><button id="wave-select" type="button" aria-pressed="false">Select region</button></div><div class="wave-zoom"><button id="wave-zoom-out" type="button" aria-label="Zoom out waveform">−</button><span id="wave-zoom-label">Full track</span><button id="wave-zoom-in" type="button" aria-label="Zoom in waveform">＋</button><button id="wave-fit" type="button">Fit selection</button></div></div><div id="wave-overview" class="wave-overview" tabindex="0" role="slider" aria-label="Track overview navigation" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><canvas aria-hidden="true"></canvas><div class="wave-viewport"></div></div><div id="wave-editor" class="wave-editor" tabindex="0" role="slider" aria-label="Audio playhead" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><canvas aria-hidden="true"></canvas><div id="wave-region" class="wave-region"><button id="wave-move" class="wave-move" type="button" aria-label="Move selected audio region" title="Drag to move the selection">DRAG SECTION</button><button id="wave-left" class="wave-handle wave-left" type="button" role="slider" aria-label="Selection start" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><span></span></button><button id="wave-right" class="wave-handle wave-right" type="button" role="slider" aria-label="Selection end" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><span></span></button></div><span class="wave-playhead" aria-hidden="true"></span><p id="wave-empty">Drop an audio track here, or choose a file above.</p></div><div class="wave-ruler" aria-hidden="true"></div><div class="wave-bottom"><div class="wave-transport"><button id="studio-preview" aria-keyshortcuts="Space" type="button" class="primary">▶ Play selection</button><label class="wave-loop"><input id="wave-loop" type="checkbox"> Loop selection</label></div><output id="wave-readout" aria-live="polite">Select a 5–30 second promotional section.</output></div><p class="wave-help">Press Space to play or pause the selection. Double-click the waveform to play from that point. Choose Select region and drag to mark a section. Drag either orange edge to hear the trim forward or backward. Drag the top bar to move the section. Arrow keys adjust focused controls; Shift makes larger changes.</p>`;
  const $=s=>host.querySelector(s),editor=$('#wave-editor'),overview=$('#wave-overview'),region=$('#wave-region');
  let audio=null,peaks=null,total=0,start=0,length=15,viewStart=0,span=60,mode='scrub',gesture=null,frame=0,dead=false,preview=false;
  const busy=()=>isBusy?.()||false;
  function resizeCanvas(canvas,height){const width=Math.max(1,canvas.parentElement.clientWidth),ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);return{ctx,width,height};}
  function drawWave(canvas,height,left,range){const {ctx,width}=resizeCanvas(canvas,height);ctx.fillStyle='#141414';ctx.fillRect(0,0,width,height);ctx.strokeStyle='#292929';ctx.beginPath();ctx.moveTo(0,height/2);ctx.lineTo(width,height/2);ctx.stroke();if(!peaks||!total)return;const step=overview.contains(canvas)?3:4;for(let x=0;x<width;x+=step){const a=clamp(Math.floor((left+x/width*range)/total*peaks.length),0,peaks.length-1),b=clamp(Math.ceil((left+(x+step)/width*range)/total*peaks.length),a+1,peaks.length);let value=0;for(let i=a;i<b;i++)value=Math.max(value,peaks[i]);const t=left+x/width*range;ctx.fillStyle=t>=start&&t<=start+length?'#ff6b26':'#96968f';const h=Math.max(2,value*(height-38));ctx.fillRect(x,(height-h)/2,Math.max(1,step-1),h);}}
  function updatePlayhead(){cancelAnimationFrame(frame);if(dead||!total)return;enforceSelection();const x=(player.currentTime-viewStart)/span*100,needle=$('.wave-playhead');needle.style.left=`${clamp(x,0,100)}%`;needle.hidden=x<0||x>100;editor.setAttribute('aria-valuenow',player.currentTime.toFixed(2));editor.setAttribute('aria-valuetext',clock(player.currentTime));if(!player.paused)frame=requestAnimationFrame(updatePlayhead);}
  function draw(){if(dead)return;drawWave(overview.querySelector('canvas'),58,0,total||1);drawWave(editor.querySelector('canvas'),188,viewStart,span);const left=(start-viewStart)/span*100,right=(start+length-viewStart)/span*100;region.style.left=`${left}%`;region.style.width=`${right-left}%`;region.hidden=!audio;$('.wave-viewport').style.left=`${total?viewStart/total*100:0}%`;$('.wave-viewport').style.width=`${total?span/total*100:100}%`;$('#wave-empty').hidden=!!audio;$('#wave-track-length').textContent=total?`${clock(total)} / track length`:'No track loaded';$('#wave-zoom-label').textContent=total?`${Math.round(span)}s view`:'Full track';$('#wave-readout').textContent=total?`${clock(start)} → ${clock(start+length)} / ${length.toFixed(2)} seconds`:'Select a 5–30 second promotional section.';$('#wave-left').setAttribute('aria-valuenow',start.toFixed(2));$('#wave-left').setAttribute('aria-valuetext',clock(start));$('#wave-right').setAttribute('aria-valuenow',(start+length).toFixed(2));$('#wave-right').setAttribute('aria-valuetext',clock(start+length));for(const el of [editor,overview,$('#wave-left'),$('#wave-right')])el.setAttribute('aria-valuemax',String(total));overview.setAttribute('aria-valuenow',String(viewStart));const end=start+length;$('#wave-left').setAttribute('aria-valuemin',String(Math.max(0,end-30)));$('#wave-left').setAttribute('aria-valuemax',String(Math.max(0,end-5)));$('#wave-right').setAttribute('aria-valuemin',String(start+5));$('#wave-right').setAttribute('aria-valuemax',String(Math.min(total,start+30)));const count=host.clientWidth<480?4:6;$('.wave-ruler').innerHTML=Array.from({length:count+1},(_,i)=>`<span>${clock(viewStart+span*i/count)}</span>`).join('');updatePlayhead();}
  function ensureView(){if(start<viewStart||start+length>viewStart+span){span=Math.min(total,Math.max(span,length*1.35));viewStart=clamp(start-(span-length)/2,0,Math.max(0,total-span));}}
  function setSelection(nextStart,nextLength,{emit=true,reveal=false}={}){if(!audio)return;length=clamp(nextLength,5,Math.min(30,total));start=clamp(nextStart,0,Math.max(0,total-length));if(reveal)ensureView();if(emit)onChange({start:+start.toFixed(2),duration:+length.toFixed(2)});draw();}
  function seek(t){if(!audio||busy())return;preview=false;player.currentTime=clamp(t,0,total);updatePlayhead();}
  function point(event,element,offset,range){const box=element.getBoundingClientRect();return offset+clamp((event.clientX-box.left)/box.width,0,1)*range;}
  let scratchContext=null,lastGrain=-Infinity;
  const grains=new Set();
  function armScratch(){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return;
   scratchContext??=new Context({latencyHint:'interactive'});
   if(scratchContext.state!=='running')scratchContext.resume().catch(()=>{});
   lastGrain=-Infinity;
  }
  function stopScratch(){
   for(const source of grains)source.stop();
   grains.clear();
  }
  // Use short, windowed pieces of the decoded track so backward trims play backward too.
  function audition(edge,previous,elapsed){
   const ctx=scratchContext;
   if(!ctx||ctx.state!=='running'||edge===previous||ctx.currentTime-lastGrain<.023)return;
   lastGrain=ctx.currentTime;
   const rate=clamp(Math.abs(edge-previous)/Math.max(.008,elapsed),.5,3);
   const size=Math.min(audio.length,Math.ceil(.075*rate*audio.sampleRate));
   const first=clamp(Math.round(edge*audio.sampleRate)-Math.floor(size/2),0,audio.length-size);
   const grain=ctx.createBuffer(audio.numberOfChannels,size,audio.sampleRate);
   for(let ch=0;ch<audio.numberOfChannels;ch++){
    const samples=grain.getChannelData(ch);
    samples.set(audio.getChannelData(ch).subarray(first,first+size));
    if(edge<previous)samples.reverse();
   }
   const source=ctx.createBufferSource(),gain=ctx.createGain(),now=ctx.currentTime;
   source.buffer=grain;
   source.playbackRate.value=rate;
   gain.gain.setValueAtTime(0,now);
   gain.gain.linearRampToValueAtTime(.45,now+.012);
   gain.gain.linearRampToValueAtTime(0,now+grain.duration/rate);
   source.connect(gain).connect(ctx.destination);
   grains.add(source);
   source.onended=()=>{grains.delete(source);source.disconnect();gain.disconnect();};
   source.start();
  }
  function begin(event){if(!audio||busy()||gesture||event.button>0)return;const id=event.target.closest('button')?.id;const kind=id==='wave-left'?'left':id==='wave-right'?'right':id==='wave-move'?'move':mode;if(event.target.closest('button')&&!['left','right','move'].includes(kind))return;event.preventDefault();(event.target.closest('button')||editor).focus({preventScroll:true});player.pause();preview=false;const at=point(event,editor,viewStart,span);if(kind==='left'||kind==='right')armScratch();gesture={kind,at,x:event.clientX,lastTime:event.timeStamp,start,end:start+length,length,pointer:event.pointerId};editor.setPointerCapture(event.pointerId);if(kind==='scrub')seek(at);}
  function move(event){if(!gesture||busy()||event.pointerId!==gesture.pointer)return;const at=point(event,editor,viewStart,span),g=gesture,previous=g.kind==='left'?start:start+length;if(g.kind==='scrub')seek(at);else if(g.kind==='move')setSelection(g.start+at-g.at,g.length);else if(g.kind==='left'){const left=clamp(g.start+at-g.at,Math.max(0,g.end-30),g.end-5);setSelection(left,g.end-left);}else if(g.kind==='right')setSelection(g.start,clamp(g.length+at-g.at,5,Math.min(30,total-g.start)));else if(Math.abs(event.clientX-g.x)>2){const left=Math.min(at,g.at),right=Math.max(at,g.at);setSelection(left,right-left);}if(g.kind==='left'||g.kind==='right'){const edge=g.kind==='left'?start:start+length;audition(edge,previous,(event.timeStamp-g.lastTime)/1000);g.lastTime=event.timeStamp;seek(edge);}}
  function finish(event){if(gesture?.pointer!==event.pointerId)return;stopScratch();if(editor.hasPointerCapture(event.pointerId))editor.releasePointerCapture(event.pointerId);gesture=null;}
  editor.addEventListener('pointerdown',begin);editor.addEventListener('pointermove',move);editor.addEventListener('pointerup',finish);editor.addEventListener('pointercancel',finish);editor.addEventListener('lostpointercapture',finish);
  let overviewPointer=null;function navigate(event){if(!audio||busy())return;viewStart=clamp(point(event,overview,0,total)-span/2,0,Math.max(0,total-span));draw();}overview.addEventListener('pointerdown',event=>{if(busy()||!audio)return;overviewPointer=event.pointerId;overview.setPointerCapture(event.pointerId);navigate(event);});overview.addEventListener('pointermove',event=>{if(overviewPointer===event.pointerId)navigate(event);});overview.addEventListener('pointerup',()=>overviewPointer=null);overview.addEventListener('pointercancel',()=>overviewPointer=null);
  host.addEventListener('keydown',event=>{if(!audio||busy())return;const id=event.target.id,delta=(event.shiftKey?1:.1)*(event.key==='ArrowLeft'||event.key==='ArrowDown'?-1:1);if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;if(!['wave-left','wave-right','wave-move','wave-editor','wave-overview'].includes(id))return;event.preventDefault();if(id==='wave-left'){const end=start+length,next=event.key==='Home'?Math.max(0,end-30):event.key==='End'?end-5:clamp(start+delta,Math.max(0,end-30),end-5);setSelection(next,end-next,{reveal:true});}else if(id==='wave-right'){const next=event.key==='Home'?start+5:event.key==='End'?Math.min(total,start+30):clamp(start+length+delta,start+5,Math.min(total,start+30));setSelection(start,next-start,{reveal:true});}else if(id==='wave-move')setSelection(event.key==='Home'?0:event.key==='End'?total-length:start+delta,length,{reveal:true});else if(id==='wave-overview'){viewStart=clamp(event.key==='Home'?0:event.key==='End'?total-span:viewStart+delta*10,0,Math.max(0,total-span));draw();}else seek(event.key==='Home'?0:event.key==='End'?total:player.currentTime+delta);});
  function setMode(next){mode=next;$('#wave-scrub').setAttribute('aria-pressed',String(mode==='scrub'));$('#wave-select').setAttribute('aria-pressed',String(mode==='select'));editor.dataset.mode=mode;}
  $('#wave-scrub').onclick=()=>setMode('scrub');$('#wave-select').onclick=()=>setMode('select');
  function zoom(factor){if(!audio||busy())return;const center=viewStart+span/2;span=clamp(span*factor,Math.min(total,8),total);viewStart=clamp(center-span/2,0,Math.max(0,total-span));draw();}
  $('#wave-zoom-in').onclick=()=>zoom(.5);$('#wave-zoom-out').onclick=()=>zoom(2);$('#wave-fit').onclick=()=>{if(!audio||busy())return;span=Math.min(total,Math.max(8,length*1.4));viewStart=clamp(start-(span-length)/2,0,Math.max(0,total-span));draw();};
  function playFrom(position,selectionOnly){
   if(!audio||busy())return;
   preview=selectionOnly||loop.checked;
   if(loop.checked&&(position<start||position>=start+length))position=start;
   onPlaySelection?.(selectionOnly);
   player.currentTime=clamp(position,0,total);
   player.play().catch(()=>{});
  }
  editor.addEventListener('dblclick',event=>{
   if(!event.target.closest('button'))playFrom(point(event,editor,viewStart,span),false);
  });
  function togglePlayback(){
   if(!player.paused)player.pause();
   else playFrom(start,true);
  }
  $('#studio-preview').onclick=togglePlayback;
  function shortcut(event){
   if(event.code!=='Space'||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
      event.defaultPrevented||event.isComposing||!audio||busy()||!host.isConnected)return;
   const target=event.target;
   if(target.isContentEditable||target.closest('input,textarea,select,summary,a,video,audio,[role="textbox"]'))return;
   if(target.closest('button')&&!target.closest('.wave-handle,.wave-move,#studio-preview'))return;
   event.preventDefault();
   if(!event.repeat)togglePlayback();
  }
  document.addEventListener('keydown',shortcut);
  const loop=$('#wave-loop');
  loop.addEventListener('click',event=>{if(event.detail)editor.focus({preventScroll:true});});
  loop.addEventListener('change',()=>{
   if(loop.checked&&!player.paused){
    preview=true;
    enforceSelection();
   }
  });
  function enforceSelection(){
   if(player.paused||!audio||busy()||(!preview&&!loop.checked))return;
   const at=player.currentTime;
   if(loop.checked&&(at<start||at>=start+length))player.currentTime=start;
   else if(at>=start+length){player.pause();preview=false;}
  }
  function ended(){
   if(audio&&loop.checked&&player.ended&&!busy()&&host.isConnected)playFrom(start,true);
  }
  function playing(){$('#studio-preview').textContent='Ⅱ Pause';updatePlayhead();}
  function paused(){$('#studio-preview').textContent='▶ Play selection';updatePlayhead();}
  player.addEventListener('ended',ended);
  player.addEventListener('play',playing);player.addEventListener('pause',paused);player.addEventListener('timeupdate',updatePlayhead);player.addEventListener('seeked',updatePlayhead);
  const observer=new ResizeObserver(()=>draw());observer.observe(host);draw();
  return{load(buffer,selection,preparedPeaks){audio=buffer;total=buffer.duration;span=Math.min(total,60);viewStart=0;if(preparedPeaks)peaks=preparedPeaks;else{const count=Math.min(12000,buffer.length),channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));peaks=new Float32Array(count);const block=buffer.length/count;let maximum=0;for(let i=0;i<count;i++){let peak=0;for(let j=Math.floor(i*block);j<Math.min(buffer.length,(i+1)*block);j+=Math.max(1,Math.floor(block/150)))for(const ch of channels)peak=Math.max(peak,Math.abs(ch[j]));peaks[i]=peak;maximum=Math.max(maximum,peak);}if(maximum>0)for(let i=0;i<count;i++)peaks[i]=Math.pow(peaks[i]/maximum,.8);}setSelection(selection.start,selection.duration,{emit:false,reveal:true});return peaks;},sync(selection){if(!audio)return;if(Number.isFinite(selection.start)&&Number.isFinite(selection.duration)&&selection.start>=0&&selection.duration>=5&&selection.duration<=30&&selection.start+selection.duration<=total+.001)setSelection(selection.start,selection.duration,{emit:false,reveal:true});},stopPreview(){preview=false;},destroy(){dead=true;document.removeEventListener('keydown',shortcut);player.removeEventListener('ended',ended);player.pause();stopScratch();scratchContext?.close().catch(()=>{});observer.disconnect();cancelAnimationFrame(frame);player.removeEventListener('play',playing);player.removeEventListener('pause',paused);player.removeEventListener('timeupdate',updatePlayhead);player.removeEventListener('seeked',updatePlayhead);}};
 }
 window.FreqWaveform={mount};
})();
