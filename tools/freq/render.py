"""Render three repeatable, local, audio-reactive vertical promotional videos."""
import argparse,json,math,subprocess,time
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance
import soundfile as sf
W,H,FPS=1080,1920,30
ORANGE='#ff4d00'; PAPER='#f0efe9';INK='#0a0a0a'
FONTS=Path('/System/Library/Fonts/Supplemental')
def font(size,bold=False):return ImageFont.truetype(str(FONTS/('Impact.ttf' if bold else 'Arial.ttf')),size*2)
def text(d,xy,s,size=12,fill=PAPER,bold=False):d.text((xy[0]*2,xy[1]*2),s,font=font(size,bold),fill=fill)
def line(d,coords,fill=PAPER,width=1):d.line(tuple(v*2 for v in coords),fill=fill,width=width*2)
def rect(d,coords,fill):d.rectangle(tuple(v*2 for v in coords),fill=fill)
def fit_title(d,title,y,color,maxsize=110):
    size=maxsize
    while d.textbbox((0,0),title,font=font(size,True))[2]>900 and size>16:size-=1
    text(d,(44,y),title,size,color,True)
def run(cmd):subprocess.run(cmd,check=True,stdout=subprocess.DEVNULL)
def main():
    p=argparse.ArgumentParser();p.add_argument('--audio',required=True);p.add_argument('--artwork',required=True);p.add_argument('--analysis',required=True);p.add_argument('--output',required=True);p.add_argument('--title',default='Peaking');p.add_argument('--artist',default='KTRLFREQ');p.add_argument('--start',type=float);p.add_argument('--duration',type=float);a=p.parse_args()
    out=Path(a.output);out.mkdir(parents=True,exist_ok=True);analysis=json.loads(Path(a.analysis).read_text());start=a.start if a.start is not None else analysis['selected']['start'];duration=a.duration or analysis['clip_duration_seconds'];duration=round(duration*FPS)/FPS
    if start<0 or duration<=0 or start+duration>analysis['duration_seconds']:raise ValueError('Clip lies outside source audio')
    clip=out/'peaking-promo.wav';run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(start),'-i',a.audio,'-t',str(duration),'-af',f'afade=t=in:d=0.012,afade=t=out:st={duration-.12}:d=0.12','-c:a','pcm_s16le',str(clip)])
    y,sr=sf.read(clip);mono=y.mean(axis=1) if y.ndim>1 else y
    art=Image.open(a.artwork).convert('RGB');art.thumbnail((1080,1080));cover=art.resize((840,840),Image.Resampling.LANCZOS)
    bg=ImageEnhance.Brightness(art.resize((1920,1920),Image.Resampling.LANCZOS).crop((420,0,1500,1920)).filter(ImageFilter.GaussianBlur(18))).enhance(.28)
    beats=np.array(analysis['beat_times'])-start;beats=beats[(beats>=0)&(beats<=duration)]
    records=[]
    for style in ['after-hours','signal-orange','type-in-motion']:
        began=time.monotonic();base=bg.copy() if style=='after-hours' else Image.new('RGB',(W,H),ORANGE if style=='signal-orange' else INK)
        d=ImageDraw.Draw(base);fg=INK if style=='signal-orange' else PAPER
        text(d,(44,92),a.artist.upper(),20,fg,True);text(d,(44,125),'ORIGINAL SOUND / INDEPENDENT MUSIC',8,fg);line(d,(44,157,496,157),fg)
        if style=='after-hours':
            base.paste(cover,(120,420));fit_title(d,a.title.upper(),650,PAPER,90)
        elif style=='signal-orange':
            text(d,(44,190),'TURN IT',80,INK,True);text(d,(44,280),'ALL THE',80,INK,True);text(d,(44,370),'WAY UP.',80,INK,True)
            base.paste(art.resize((300,300),Image.Resampling.LANCZOS),(88,1040));text(d,(220,525),a.artist.upper(),17,INK,True);text(d,(220,555),a.title.upper(),30,INK,True);text(d,(220,610),'FEEL THE SIGNAL.',10,INK)
        else:
            text(d,(44,192),'THE FREQUENCY',14,ORANGE);text(d,(44,217),'IS RISING.',55,PAPER,True)
            for yy in range(342,635,6):line(d,(44,yy,496,yy),'#242424')
            base.paste(art.resize((180,180)),(812,1390));text(d,(44,708),a.artist.upper(),18,PAPER,True);text(d,(44,744),'BUILT FOR THE AFTER HOURS.',10,PAPER)
        line(d,(44,835,496,835),fg);text(d,(44,855),'PEAKING / '+a.artist.upper(),10,fg);text(d,(44,879),'DISCOVER YOUR NEXT FREQUENCY.',8,fg);text(d,(44,910),'FREQ / CREATIVE STUDY 001',7,fg)
        target=out/f'peaking-{style}.mp4';log=out/f'{style}.log'
        cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','pipe:0','-i',str(clip),'-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-t',str(duration),'-movflags','+faststart',str(target)]
        with log.open('w') as err:
            proc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=err)
            try:
                for n in range(round(duration*FPS)):
                    t=n/FPS;frame=base.copy();draw=ImageDraw.Draw(frame)
                    previous=beats[beats<=t];pulse=math.exp(-max(0,t-previous[-1])*10) if len(previous) else 0
                    if style=='after-hours':
                        # A restrained crop pulse on detected beats; the artwork remains intact.
                        scale=1+.012*pulse;side=round(840*scale);img=cover.resize((side,side),Image.Resampling.BILINEAR);frame.paste(img,(120-(side-840)//2,420-(side-840)//2))
                    elif style=='signal-orange':
                        x=440;y0=560;r=round(15+10*pulse);draw.ellipse(((x-r)*2,(y0-r)*2,(x+r)*2,(y0+r)*2),fill=INK)
                    else:
                        shift=round(7*pulse);text(draw,(44+shift,365),a.title.upper(),104,ORANGE,True);text(draw,(44-shift,484),a.title.upper(),104,PAPER,True)
                    # Frequency bars reflect actual short-time FFT magnitudes of the excerpt.
                    sample=mono[int(t*sr):int(t*sr)+2048];sample=np.pad(sample,(0,max(0,2048-len(sample))));spectrum=np.abs(np.fft.rfft(sample*np.hanning(2048)));edges=np.geomspace(2,900,37).astype(int)
                    for j in range(36):
                        val=float(np.mean(spectrum[edges[j]:max(edges[j]+1,edges[j+1])]))
                        height=min(55,4+math.log1p(val)*13);x=44+j*12.6;rect(draw,(x,816-height,x+7,816),fg if style=='signal-orange' else ORANGE)
                    rect(draw,(44,834,44+452*t/duration,836),fg if style=='signal-orange' else ORANGE)
                    if n==FPS:frame.save(out/f'{style}-poster.jpg',quality=94)
                    proc.stdin.write(frame.tobytes())
                proc.stdin.close()
                if proc.wait()!=0:raise RuntimeError(log.read_text())
            except BaseException:
                proc.kill();proc.wait();raise
        probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(target)]));video=next(s for s in probe['streams'] if s['codec_type']=='video');audio=next(s for s in probe['streams'] if s['codec_type']=='audio')
        assert (video['width'],video['height'])==(1080,1920)
        assert abs(float(video['duration'])-float(audio['duration']))<.1
        run(['ffmpeg','-v','error','-i',str(target),'-f','null','-'])
        record=dict(style=style,file=target.name,render_seconds=round(time.monotonic()-began,2),bytes=target.stat().st_size,duration_seconds=float(video['duration']),width=video['width'],height=video['height'],video_codec=video['codec_name'],audio_codec=audio['codec_name'],decode_check='passed');records.append(record);print(json.dumps(record),flush=True)
    (out/'render-report.json').write_text(json.dumps(dict(artist=a.artist,title=a.title,start_seconds=start,duration_seconds=duration,estimated_bpm=analysis['estimated_bpm'],release_status='Not provided; no release-date or availability claims added',external_service_cost=0,notes='Native 1080x1920 frames. Audio FFT bars and estimated-beat motion. All three templates share the same excerpt for comparison. Creative review still required.',exports=records),indent=2))
if __name__=='__main__':main()
