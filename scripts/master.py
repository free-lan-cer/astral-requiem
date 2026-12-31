"""Select local-llm-asset takes and export the offline distribution catalog."""
from forge import ROOT, RAW, LIVE
from recipes import jobs
from score_export import publish, master_battles
from music_quality import export_section
from neural_audio import write_audio
import json, shutil
import soundfile as sf
import numpy as np

# Values refer to generated originals, never to another project's library.
rejected={'celeste','lyra','nocturne','luna','wisp','mirror','hora','comet','eclipsecore','seal','sigil','guardian0','seraph'}
catalog=[]

def master(path,take,meta):
    original=RAW/'audio8'/(take+'.ogg')
    x,s=sf.read(original,dtype='float32',always_2d=True)
    loop=meta['task']['type']=='bgm'
    overlap=meta['details'].get('quality',{}).get('crossfade_ms',0)
    if loop or path.stem=='stream':
        start,end=(0,len(x)/s) if loop else (.10,1.17)
        spec=meta['task']['spec']
        tempo=spec.get('bpm',300)
        beat=60/tempo
        # These two local takes contain near-silence before the loop point.
        # The title also goes silent between phrases. Join on the beat.
        if take=='title' and spec.get('seed')==570415:
            left,skip,fade=[round(n*beat*s) for n in (55,16,2)]
            mix=np.linspace(0,np.pi/2,fade,dtype=x.dtype)[:,None]
            seam=x[left:left+fade]*np.cos(mix)+x[left+skip:left+skip+fade]*np.sin(mix)
            x=np.concatenate((x[:left],seam,x[left+skip+fade:]))
            end=min(len(x)/s,62-skip/s)
        elif take=='ending':
            end=min(end,68.25)
        seconds=np.floor((end-start)/beat-2)*beat
        x,join=export_section(x[round(s*start):round(s*end)],s,seconds,dict(loop=True,bpm=tempo))
        overlap=join['crossfade_ms']
        rms=float(np.sqrt(np.mean(x*x)))
        gain=min(.86/np.max(abs(x)),.113/rms)
        write_audio(path,(x*gain).astype('float32'),s,'ogg')
    else:
        shutil.copyfile(original,path)
    out,s=sf.read(path,dtype='float32')
    stats=dict(seconds=round(len(out)/s,3),rms=round(float(np.sqrt(np.mean(out**2))),4),
               peak=round(float(np.max(abs(out))),4),edgeDelta=round(float(np.max(abs(out[0]-out[-1]))),5),
               crossfadeMs=overlap)
    if not .015<stats['rms']<.5 or stats['peak']>=1.01 or (loop and not overlap):
        raise ValueError((path,stats))
    print(path.stem,stats)
    return stats

if __name__=='__main__':
    master_battles()
    for id,task in jobs.items():
        path=LIVE/(id+('.webp' if task['type']=='image' else '.ogg'))
        if path.stem in rejected:
            if path.is_file():
                drafts=RAW.parent/'drafts'
                drafts.mkdir(exist_ok=True)
                path.replace(drafts/path.name)
            continue
        take=path.stem
        base=RAW if task['type']=='image' else RAW/'audio8'
        meta=json.loads((base/(take+'.json')).read_text(encoding='utf8'))
        task=meta['task']
        info=meta['details']
        sound=task['type']!='image'
        args=task['spec'] if sound else task
        metrics=master(path,take,meta) if sound else info
        model=info['model'] if sound else task['model']
        license=('ACE-Step 1.5' if task['type']=='bgm' else 'Stable Audio 3 / Stability AI Community License') if sound else 'CreativeML Open RAIL++-M'
        catalog.append(dict(id=id,type=task['type'],relativePath=path.relative_to(ROOT/'public').as_posix(),
           source='local-llm-asset',model=model,license=license+' · commercial clearance pending',
           prompt=args['prompt'],seed=info.get('render_seed',args['seed']),take=take,
           fallback='silence' if sound else 'procedural texture / CSS',loop=task['type']=='bgm' or id=='sfx/stream',
           metrics=metrics))
    catalog=publish(catalog)
    print('Published locally:',len(catalog))
