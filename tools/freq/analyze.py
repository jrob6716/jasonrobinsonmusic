"""Local audio analysis and beat-aligned promotional section recommendations."""
import argparse,json
from pathlib import Path
import numpy as np
import librosa

def analyze(path):
    y,sr=librosa.load(path,sr=22050,mono=True)
    hop=512
    onset=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop)
    tempo,frames=librosa.beat.beat_track(onset_envelope=onset,sr=sr,hop_length=hop)
    bpm=float(np.asarray(tempo).reshape(-1)[0])
    beats=librosa.frames_to_time(frames,sr=sr,hop_length=hop)
    rms=librosa.feature.rms(y=y,hop_length=hop)[0]
    times=librosa.frames_to_time(np.arange(len(rms)),sr=sr,hop_length=hop)
    duration=len(y)/sr
    # Eight bars at 4/4, assuming the detected beat corresponds to a quarter note.
    clip_duration=32*60/bpm
    candidates=[]
    for i in range(0,len(beats)-32,4):
        start=float(beats[i]); end=start+clip_duration
        if start<20 or end>duration-20:continue
        mask=(times>=start)&(times<end)
        before=(times>=start-4)&(times<start)
        energy=float(np.mean(rms[mask])); contrast=energy-float(np.mean(rms[before]))
        density=float(np.mean(onset[max(0,int(start*sr/hop)):int(end*sr/hop)]))
        candidates.append(dict(start=round(start,3),end=round(end,3),energy=energy,contrast=contrast,density=density))
    energies=np.array([c['energy'] for c in candidates]); contrasts=np.array([c['contrast'] for c in candidates]); densities=np.array([c['density'] for c in candidates])
    for c in candidates:
        c['score']=round(float(.55*c['energy']/max(energies.max(),1e-6)+.30*max(0,c['contrast'])/max(contrasts.max(),1e-6)+.15*c['density']/max(densities.max(),1e-6)),4)
    selected=[]
    for c in sorted(candidates,key=lambda c:c['score'],reverse=True):
        if all(abs(c['start']-s['start'])>=clip_duration for s in selected):selected.append(c)
        if len(selected)==3:break
    return dict(source=str(Path(path).resolve()),duration_seconds=round(duration,3),estimated_bpm=round(bpm,2),beat_times=beats.tolist(),clip_duration_seconds=round(clip_duration,3),selected=selected[0],alternatives=selected[1:],method='Heuristic: sustained RMS energy (55%), energy lift (30%), onset activity (15%). Beat-aligned start; 32-beat duration. Phrase/downbeat and hook recognition are not verified.',tempo_note='Automatic tempo estimate; half/double-time ambiguity and manual correction remain possible.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('audio');p.add_argument('--output',required=True);a=p.parse_args();out=Path(a.output);out.parent.mkdir(parents=True,exist_ok=True);result=analyze(a.audio);out.write_text(json.dumps(result,indent=2));print(json.dumps({k:v for k,v in result.items() if k!='beat_times'},indent=2))
