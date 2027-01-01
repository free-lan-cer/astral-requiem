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
from ensemble import arrange, KIT, RATE

EXPORT=SCORE/'exports'
EXPORT.mkdir(exist_ok=True)
MANIFEST=ROOT/'assets-manifest.json'
ALL={**TICKS, **{name:round(32*240*60/BRIEFS[name][1]) for name in ('title','ending')}}
INSTRUMENTS=sorted({take for take,_,_ in KIT}|{'witch7-3'})
ARRANGEMENT='ensemble-2'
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
    if dest.exists() and note.exists() and note.stat().st_mtime>max(source.stat().st_mtime, Path(__file__).with_name('ensemble.py').stat().st_mtime):
        saved=json.loads(note.read_text(encoding='utf8'))
        if saved.get('arrangement')==ARRANGEMENT and saved['take']==stem and saved['metrics']['seconds']==target:return saved
    x,rate=sf.read(source,dtype='float32',always_2d=True)
    if rate%60 or x.shape[1]!=2:raise ValueError('Unexpected input format')
    if rate!=RATE:raise ValueError('Expected 48 kHz instrument banks')
    samples=ALL[name]*(rate//60)
    # The menu cues wrap after 32 complete bars. Reserve two beats for the seam.
    data=arrange(name,spec,x,target+1.5 if loop else target)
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
    write_audio(temp,data,rate,'ogg')
    del data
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
        fallback='silence',loop=loop,metrics=dict(seconds=target,
        sampleRate=s,frames=len(out),renderSeconds=spec['music_seconds'],
        peak=round(peak,4),rms=round(rms,4),introRms=round(float(np.sqrt(np.mean(out[:s*4]**2))),4)))
    if loop:row['metrics'].update(crossfadeMs=join['crossfade_ms'])
    else:row['metrics'].update(gameTicks=TICKS[name],fadeOutMs=700)
    row.update(arrangement=ARRANGEMENT,instrumentTakes=sorted(set(INSTRUMENTS+[stem])))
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
