"""Arrange the local performances into a continuous score and master to the exact
frame count. Never fill remaining time by repeating a passage or adding silence.
"""
import json, shutil, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from battle_music import TICKS, SCORE, energy, quiet_regions, selection, BRIEFS
from forge import ROOT, LIVE
from neural_audio import write_audio
from music_quality import export_section
from scipy.ndimage import gaussian_filter1d

EXPORT=SCORE/'exports'
EXPORT.mkdir(exist_ok=True)
MANIFEST=ROOT/'assets-manifest.json'
ALL={**TICKS, **{name:round(32*240*60/BRIEFS[name][1]) for name in ('title','ending')}}
RATE=48000
ARRANGEMENT='ace-planner-1'

def performance(x, samples, boss, loop):
    """Keep the ACE performance. Crossfade rests longer than a beat and
    choose a clean downbeat with enough continuous material after it."""
    cuts=quiet_regions(energy(x,RATE),.011)
    for a,b in reversed(cuts):
        left,right=round(a*RATE),round(b*RATE)
        if a<.6:
            x=x[right:]
        elif len(x)-right<RATE//2:
            x=x[:left]
        else:
            n=RATE//6
            fade=np.linspace(0,np.pi/2,n,dtype='float32')[:,None]
            bridge=x[left-n:left]*np.cos(fade)+x[right:right+n]*np.sin(fade)
            x=np.concatenate([x[:left-n],bridge,x[right+n:]])
    room=len(x)-samples-(2 if loop else 1)*RATE
    if room<0:raise ValueError('Not enough continuous material in take')
    hop=RATE//100
    power=(x[:len(x)//hop*hop].reshape(-1,2*hop)**2).mean(1)
    avg=np.sqrt(gaussian_filter1d(power,90))
    # Slow ride on the bus, preserving the dynamics inside each bar.
    gains=np.clip((.135/np.maximum(.02,avg))**.63,.56,2.1)
    for j in range(0,len(x),RATE*5):
        segment=x[j:j+RATE*5]
        segment*=np.interp((j+np.arange(len(segment)))/hop,np.arange(len(gains)),gains)[:,None]
    loud=power*gains**2
    idx=np.arange(room//hop+1)
    attack=np.sqrt(loud[idx+2])-np.sqrt(loud[np.maximum(0,idx-1)])
    intro=np.sqrt(np.convolve(loud,np.ones(400)/400,'valid')[idx])
    score=attack*.14+intro*(1 if boss else .47)-idx*(.000003 if boss else .000018)
    start=max(0,int(np.argmax(score))-1)*hop
    data=x[start:start+samples+2*RATE]
    data=np.tanh(data*(.148/np.sqrt(np.mean(data**2)))/.84)*.84
    return data,dict(startSeconds=start/RATE,trimmedRests=cuts)

def export(name,variation=0):
    stem=f'{name}-{variation}'
    meta=json.loads((SCORE/(stem+'.json')).read_text(encoding='utf8'))
    spec=meta['spec']
    info=meta['details']
    target=ALL[name]/60
    loop=name not in TICKS
    source=SCORE/(stem+'.wav')
    dest=EXPORT/(name+'.ogg')
    note=dest.with_suffix('.json')
    if dest.exists() and note.exists() and note.stat().st_mtime>max(source.stat().st_mtime, Path(__file__).stat().st_mtime):
        saved=json.loads(note.read_text(encoding='utf8'))
        if saved.get('arrangement')==ARRANGEMENT and saved['take']==stem and saved['metrics']['seconds']==target:return saved
    x,rate=sf.read(source,dtype='float32',always_2d=True)
    if rate%60 or x.shape[1]!=2:raise ValueError('Unexpected input format')
    if rate!=RATE:raise ValueError('Expected 48 kHz instrument banks')
    samples=ALL[name]*(rate//60)
    # The menu cues wrap after 32 complete bars. Reserve two beats for the seam.
    data,edit=performance(x,samples,name.startswith('witch'),loop)
    del x
    data,join=export_section(data,rate,target,dict(loop=loop,bpm=spec['bpm']))
    assert len(data)==samples
    if loop and not join.get('crossfade_ms'):raise ValueError('Loop seam missing')
    data*=min(.84/np.max(abs(data)),(.113 if loop else .134)/np.sqrt(np.mean(data*data)))
    if not loop:
        fade=round(rate*.7)
        data[:rate//100]*=np.linspace(0,1,rate//100,dtype='float32')[:,None]
        data[-fade:]*=np.linspace(1,0,fade,dtype='float32')[:,None]
    temp=EXPORT/(name+'-encode.ogg')
    # Lossy encoding can overshoot an otherwise clean PCM transient.
    # Re-encode the original signal with additional headroom if needed.
    for attempt in range(3):
        write_audio(temp,data,rate,'ogg')
        out,s=sf.read(temp,dtype='float32',always_2d=True)
        peak=float(abs(out).max())
        if peak<.97:break
        data*=.89/peak
    del data
    rms=float(np.sqrt((out*out).mean()))
    gaps=quiet_regions(energy(out,s),.007)
    if s!=rate or len(out)!=samples or not .035<rms<.18 or peak>=1 or gaps:
        print(name,'encode check failed',s,len(out),samples,rms,peak,gaps)
        return None
    row=dict(id='bgm/'+name,type='bgm',relativePath='assets/bgm/'+name+'.ogg',source='local-llm-asset',
        model=info['model'],license='ACE-Step 1.5 · commercial clearance pending',
        prompt=spec['prompt'],seed=info['render_seed'],take=stem,bpm=spec['bpm'],key=spec['keyscale'],
        fallback='silence',loop=loop,metrics=dict(seconds=target,
        sampleRate=s,frames=len(out),renderSeconds=spec['music_seconds'],
        peak=round(peak,4),rms=round(rms,4),introRms=round(float(np.sqrt(np.mean(out[:s*4]**2))),4)))
    if loop:row['metrics'].update(crossfadeMs=join['crossfade_ms'])
    else:row['metrics'].update(gameTicks=TICKS[name],fadeOutMs=700)
    if name.startswith('witch') and row['metrics']['introRms']<.9*rms:
        raise ValueError('Weak opening: '+name)
    row.update(arrangement=ARRANGEMENT,planner=spec['music_planner'],edit=edit)
    temp.replace(dest)
    note.write_text(json.dumps(row,ensure_ascii=False,indent=2),encoding='utf8')
    print('ready',name,stem,target,round(peak,3),round(rms,3))
    return row

def master_battles():
    for name in ALL:
        if not export(*selection(name)):
            raise ValueError('Select a new take for '+name)

def publish(base):
    # Do not affect the current game until all files have passed verification.
    rows={}
    for name,ticks in ALL.items():
        path=EXPORT/(name+'.ogg')
        row=json.loads(path.with_suffix('.json').read_text(encoding='utf8'))
        f=sf.info(path)
        if row['take']!=name+'-'+str(selection(name)[1]) or row['id']!='bgm/'+name:
            raise ValueError('Wrong take for '+name)
        if (name in TICKS and row['metrics']['gameTicks']!=ticks) or f.frames*60!=ticks*f.samplerate:
            raise ValueError('Duration mismatch '+name)
        rows[row['id']]=row
    for name in ALL:
        path=LIVE/'bgm'/(name+'.ogg')
        # Windows may deny renaming an open media file served by Vite.
        shutil.copyfile(EXPORT/path.name,path)
    result=[rows.pop(item['id'],item) for item in base]
    result.extend(rows.values())
    temp=MANIFEST.with_suffix('.tmp')
    temp.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    temp.replace(MANIFEST)
    print('Installed',len(ALL),'cues, total seconds',sum(ALL.values())/60)
    return result

if __name__=='__main__':
    if sys.argv[1:]==['--publish']:
        master_battles()
        publish(json.loads(MANIFEST.read_text(encoding='utf8')))
    else:
        failed=[]
        for arg in sys.argv[1:] or list(ALL):
            if not export(*selection(arg)):failed.append(arg)
        print('Rejected',failed)
        sys.exit(bool(failed))
