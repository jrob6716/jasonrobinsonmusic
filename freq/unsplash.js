(() => {
 const home='https://unsplash.com/?utm_source=freq_studio&utm_medium=referral';
 function urlFor(value,hosts,referral=false){
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||!hosts.includes(url.hostname))throw Error('Invalid Unsplash photo link.');
  if(referral){url.searchParams.set('utm_source','freq_studio');url.searchParams.set('utm_medium','referral');}
  return url.href;
 }
 async function request(params){
  const endpoint=window.privateMusicConfig.supabaseUrl+'/functions/v1/unsplash?'+new URLSearchParams(params);
  const response=await fetch(endpoint,{headers:{apikey:window.privateMusicConfig.supabaseKey},credentials:'omit',signal:AbortSignal.timeout(20000)});
  if(response.status===404)throw Error('The Unsplash connection is awaiting setup.');
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Unsplash is unavailable.');
  return data;
 }
 async function search(query){
  const data=await request({q:query});
  return data.photos.map(photo=>({...photo,
   url:urlFor(photo.url,['images.unsplash.com','plus.unsplash.com']),
   thumb:urlFor(photo.thumb,['images.unsplash.com','plus.unsplash.com']),
   page:urlFor(photo.page,['unsplash.com'],true),profile:urlFor(photo.profile,['unsplash.com'],true),
   selection:urlFor(photo.selection,['api.unsplash.com'])
  }));
 }
 async function add(photo){
  const library=FreqVisuals.library;
  if(library.some(a=>a.credit?.provider==='Unsplash'&&a.credit.id===photo.id))throw Error('This photo is already in your library.');
  if(library.length>=12)throw Error('Use up to 12 visual assets per session.');
  const media=new Image();
  media.crossOrigin='anonymous';
  media.src=photo.url;
  await media.decode();
  await request({selection:photo.selection});
  library.push({id:crypto.randomUUID(),kind:'image',name:photo.description||'Unsplash photo',url:photo.url,media,
   width:media.naturalWidth,height:media.naturalHeight,duration:30,bytes:0,
   credit:{provider:'Unsplash',id:photo.id,kind:'image',creator:photo.creator,profile:photo.profile,page:photo.page,
    license:'https://unsplash.com/license',retrieved:new Date().toISOString()}});
 }
 window.FreqUnsplash={home,search,add};
})();
