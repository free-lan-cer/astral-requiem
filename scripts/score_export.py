"""Select a continuous performance for each combat cue and master to the exact
frame count. Never fill remaining time by repeating a passage or adding silence.
"""
import json, shutil, sys
import numpy as np
import soundfile as sf
from battle_music import TICKS, SCORE, energy, quiet_regions, selection
from forge import ROOT, LIVE
from neural_audio import write_audio

EXPORT=SCORE/'exports'
EXPORT.mkdir(exist_ok=True)
MANIFEST=ROOT/'assets-manifest.json'
def clean_window(rms,seconds):
    # Ignore brief rests. Skip gaps from the generator and long lead-outs.
    breaks=quiet_regions(rms,.009)
    start=0.
    for left,right in breaks+[(len(rms)/10,)*2]:
        if left-start>=seconds:return start
        start=right
    return None

def export(name,variation=0):
    stem=f'{name}-{variation}'
    meta=json.loads((SCORE/(stem+'.json')).read_text(encoding='utf8'))
    spec=meta['spec']
    info=meta['details']
    target=TICKS[name]/60
    source=SCORE/(stem+'.wav')
    dest=EXPORT/(name+'.ogg')
    note=dest.with_suffix('.json')
    if dest.exists() and note.exists() and note.stat().st_mtime>source.stat().st_mtime:
        saved=json.loads(note.read_text(encoding='utf8'))
        if saved['take']==stem and saved['metrics']['seconds']==target:return saved
    x,rate=sf.read(source,dtype='float32',always_2d=True)
    if rate%60 or x.shape[1]!=2:raise ValueError('Unexpected input format')
    # One silent measure between phrases in the local 190 BPM take.
    if stem=='witch6-3' and spec['music_seconds']==210:
        left=round(112.28*rate)
        bar=round(240*rate/spec['bpm'])
        fade=round(.16*rate)
        blend=np.linspace(0,1,fade,dtype='float32')[:,None]
        x[left:left+fade]=x[left:left+fade]*(1-blend)+x[left+bar:left+bar+fade]*blend
        x=np.concatenate((x[:left+fade],x[left+bar+fade:]))
    active=energy(x,rate)
    time=clean_window(active,target)
    if time is None:
        print(name,'needs a different take',json.dumps(quiet_regions(active,.009)[:4]))
        return None
    offset=round(time*rate)
    samples=TICKS[name]*(rate//60)
    data=x[offset:offset+samples]
    assert len(data)==samples
    data*=min(.87/np.max(abs(data)),.134/np.sqrt(np.mean(data*data)))
    fade=round(rate*.7)
    data[:rate//100]*=np.linspace(0,1,rate//100,dtype='float32')[:,None]
    data[-fade:]*=np.linspace(1,0,fade,dtype='float32')[:,None]
    temp=EXPORT/(name+'-encode.ogg')
    write_audio(temp,data,rate,'ogg')
    del data,x
    out,s=sf.read(temp,dtype='float32',always_2d=True)
    peak=float(abs(out).max())
    rms=float(np.sqrt((out*out).mean()))
    gaps=quiet_regions(energy(out,s),.007)
    if s!=rate or len(out)!=samples or not .035<rms<.18 or peak>=1 or gaps:
        print(name,'encode check failed',s,len(out),samples,rms,peak,gaps)
        return None
    row=dict(id='bgm/'+name,type='bgm',relativePath='assets/bgm/'+name+'.ogg',source='local-llm-asset',
        model=info['model'],license='ACE-Step 1.5 · commercial clearance pending',
        prompt=spec['prompt'],seed=info['render_seed'],take=stem,bpm=spec['bpm'],key=spec['keyscale'],
        fallback='silence',loop=False,metrics=dict(seconds=target,gameTicks=TICKS[name],
        sampleRate=s,frames=len(out),renderSeconds=spec['music_seconds'],startSeconds=float(time),
        peak=round(peak,4),rms=round(rms,4),fadeOutMs=700))
    if stem=='witch6-3' and spec['music_seconds']==210:
        row['metrics']['cut']={'at':112.28,'beats':4,'crossfadeMs':160}
    temp.replace(dest)
    note.write_text(json.dumps(row,ensure_ascii=False,indent=2),encoding='utf8')
    print('ready',name,stem,time,target,round(peak,3),round(rms,3))
    return row

def master_battles():
    for name in TICKS:
        if not export(*selection(name)):
            raise ValueError('Select a new take for '+name)

def publish(base):
    # Do not affect the current game until all files have passed verification.
    rows={}
    for name,ticks in TICKS.items():
        path=EXPORT/(name+'.ogg')
        row=json.loads(path.with_suffix('.json').read_text(encoding='utf8'))
        f=sf.info(path)
        if row['take']!=name+'-'+str(selection(name)[1]) or row['id']!='bgm/'+name:
            raise ValueError('Wrong take for '+name)
        if row['metrics']['gameTicks']!=ticks or f.frames*60!=ticks*f.samplerate:
            raise ValueError('Duration mismatch '+name)
        rows[row['id']]=row
    for name in TICKS:
        path=LIVE/'bgm'/(name+'.ogg')
        # Windows may deny renaming an open media file served by Vite.
        shutil.copyfile(EXPORT/path.name,path)
    result=[rows.pop(item['id'],item) for item in base]
    result.extend(rows.values())
    temp=MANIFEST.with_suffix('.tmp')
    temp.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    temp.replace(MANIFEST)
    print('Installed',len(TICKS),'cues, total seconds',sum(TICKS.values())/60)
    return result

if __name__=='__main__':
    if sys.argv[1:]==['--publish']:
        master_battles()
        publish(json.loads(MANIFEST.read_text(encoding='utf8')))
    else:
        failed=[]
        for arg in sys.argv[1:] or list(TICKS):
            if not export(*selection(arg)):failed.append(arg)
        print('Rejected',failed)
        sys.exit(bool(failed))
