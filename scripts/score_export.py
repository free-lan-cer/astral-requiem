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
# Only shorten rests inside a single performance. Cut whole beats, with both
# ends of the 40 ms crossfade entirely inside the measured quiet section.
RESTS={
    'road3-0':[(14.1,15.0,2),(329.6,332.8,8)],
    'witch4-2':[(164.3,167.2,8)],
    'road6-0':[(224.1,225.0,2)],
}

def shorten_rests(x,rate,stem,bpm):
    edits=RESTS.get(stem,[])
    if not edits:return x
    width=round(.04*rate)
    fade=np.linspace(0,1,width,dtype='float32')[:,None]
    quiet=quiet_regions(energy(x,rate))
    for left,right,beats in reversed(edits):
        skip=round(rate*60*beats/bpm)
        if (left,right) not in quiet or skip+width>(right-left)*rate:
            raise ValueError('Recheck musical rest for '+stem)
        a=round(((left+right)*rate-skip-width)/2)
        b=a+skip
        x[a:a+width]=x[a:a+width]*(1-fade)+x[b:b+width]*fade
        x=np.concatenate((x[:a+width],x[b+width:]))
    return x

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
    x=shorten_rests(x,rate,stem,spec['bpm'])
    active=energy(x,rate)
    time=clean_window(active,target)
    if time is None:
        print(name,'needs a different take',quiet_regions(active,.009))
        return None
    offset=round(time*rate)
    samples=TICKS[name]*(rate//60)
    data=x[offset:offset+samples]
    assert len(data)==samples
    data*=min(.86/np.max(abs(data)),.113/np.sqrt(np.mean(data*data)))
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
    if stem in RESTS:row['metrics']['trimmedRests']=[dict(fromSec=a,toSec=b,beats=n) for a,b,n in RESTS[stem]]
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
