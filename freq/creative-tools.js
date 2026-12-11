/* Deterministic editing plans and copy drafts; no external AI service. */
(() => {
  const hash = text => [...text].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,7);
  function buildCuts({clips,start,duration,bpm,beatsPerCut=4,anchor=0,seed='freq'}) {
    if(!clips.length || !Number.isFinite(bpm) || bpm<60 || bpm>220 || duration<=0) throw Error('Choose footage and a tempo between 60 and 220 BPM.');
    let span=60/bpm*beatsPerCut;
    while(duration/span>22) span*=2;
    const boundaries=[0],first=span-((start-anchor)%span+span)%span;
    for(let t=first<.15?first+span:first;t<duration-.15;t+=span)boundaries.push(t);
    boundaries.push(duration);
    const offset=hash(seed)%clips.length;
    return boundaries.slice(0,-1).map((at,i)=>{
      const length=boundaries[i+1]-at,index=(offset+i)%clips.length,clip=clips[index];
      const room=Math.max(0,clip.duration-Math.min(length,clip.duration)-.1);
      const sourceStart=room*((hash(`${seed}-${i}`)%1000)/1000);
      return {at,end:boundaries[i+1],length,index,sourceStart,loop:clip.duration<length+.05};
    });
  }
  function drafts({title,artist,style='after-hours',availability='neutral',link=''}) {
    const themes={ 'rave-edit':['For the moments you lose yourself in the sound.','One for your next late night.','From the speakers to the dance floor.'], 'retro-vhs':['A new frequency. An old-school feeling.','Press play. Rewind the feeling.','Made for your next repeat.'], 'studio-cut':['From the studio to your speakers.','A closer look at the sound.','This is where the next frequency starts.'], 'night-drive':['The soundtrack for the long way home.','After dark. Volume up.','For the journey between places.'] };
    const hooks=themes[style]||['Find your next frequency.','Let the sound take over.','A moment worth replaying.'];
    const availabilityText=availability==='out-now'?'Out now.':availability==='coming-soon'?'Coming soon.':'';
    const tags=`#${artist.replace(/[^a-z0-9]/gi,'')||'IndependentArtist'} #NewMusic #IndependentMusic #MusicDiscovery`;
    return hooks.map(hook=>({hook,caption:[hook,`${title} — ${artist}.`,availabilityText,link,tags].filter(Boolean).join('\n\n'),hashtags:tags}));
  }
  function escapeICS(value){return String(value).replace(/\r\n?/g,'\n').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');}
  function calendarICS(items){
    const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z');
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FREQ//Content Calendar//EN','CALSCALE:GREGORIAN'];
    for(const item of items){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(item.date)||!/^\d{2}:\d{2}$/.test(item.time))continue;
      const start=item.date.replaceAll('-','')+'T'+item.time.replace(':','')+'00';
      lines.push('BEGIN:VEVENT',`UID:${item.id}@freq.dirtyfreqs.com`,`DTSTAMP:${stamp}`,`DTSTART:${start}`,'DURATION:PT15M',`SUMMARY:${escapeICS(item.platform+' / '+item.title)}`,`DESCRIPTION:${escapeICS([item.approved?'Ready for manual publishing':'Draft — review before publishing',item.file,item.caption].join('\n\n'))}`,'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    // Fold by UTF-8 octets, rather than characters, as required by iCalendar.
    const encoder=new TextEncoder();
    return lines.map(line=>{let out='',chunk='',length=0;for(const char of line){const size=encoder.encode(char).length;if(length+size>73){out+=chunk+'\r\n ';chunk='';length=1;}chunk+=char;length+=size;}return out+chunk;}).join('\r\n')+'\r\n';
  }
  globalThis.FreqCreative={buildCuts,drafts,calendarICS};
})();
