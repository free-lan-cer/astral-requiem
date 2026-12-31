"""Render fresh long-form combat takes using the adjacent Asset Forge and ComfyUI.
Pass IDs to render selected cues. Scratch audio stays outside public/ until mastering.
"""
from forge import ROOT, engine, assets
from recipes import tracks
from ace_audio import sound
from pathlib import Path
import json, math, time, sys, traceback
import numpy as np
import soundfile as sf

TICKS=json.loads((Path(__file__).parent/'score.json').read_text())
SCORE=ROOT/'.local'/'score'
SCORE.mkdir(parents=True,exist_ok=True)
BRIEFS={name:(i,bpm,key,brief) for i,(name,bpm,key,brief) in enumerate(tracks)}
PICKS={'witch2':2,'road4':2,'witch4':2,'road5':1,'witch5':2,'witch6':2}

def selection(arg):
    name,_,var=arg.partition('-')
    return name,int(var) if var else PICKS.get(name,0)

def energy(x,rate):
    blocks=rate//10
    y=x[:len(x)//blocks*blocks].reshape(-1,blocks*x.shape[1])
    return np.sqrt(np.mean(y*y,axis=1))

def quiet_regions(rms,threshold=.009):
    edges=np.flatnonzero(np.diff(np.r_[0,(rms<threshold).astype(int),0]))
    return [(a/10,b/10) for a,b in edges.reshape(-1,2) if b-a>=8]

def compose(id,variation=0,seconds=None,planner=False):
    path=SCORE/f'{id}-{variation}.wav'
    duration=TICKS[id]/60
    render=seconds or (math.ceil(duration*1.045)+7 if not variation else math.ceil(duration*1.085)+12)
    if path.is_file() and path.with_suffix('.json').is_file():
        if json.loads(path.with_suffix('.json').read_text(encoding='utf8'))['spec']['music_seconds']==render:return
    i,bpm,key,brief=BRIEFS[id]
    prompt='Original instrumental Japanese fantasy arcade bullet hell battle score. '+brief+'. '
    prompt+=('Multi-phase boss battle. Each successive theme increases the tension, layered counterpoint and a dramatic full ensemble finale. ' if id.startswith('witch') else
             'Soaring aerial battle. A clear lead theme, melodic variations, key changes, contrasting solos and a brilliant final reprise. ')
    prompt+='Continuous high energy instrumental music. Driving percussion and bass from the first measure through the last, strong melodic hook, wide clean stereo mix, no vocals.'
    if variation>=2:
        prompt=('Uptempo melodic instrumental, nonstop symphonic rock, drum and bass. '
                'Steady driving beat with a powerful bassline, energetic drum fills and bright sustained lead. '
                +brief.replace('music box interlude','harpsichord').replace('fast dynamic changes','dark rock band')+
                '. Original Japanese arcade game score, evolving melodic variations, rich layers, '
                'continuous flowing arrangement with live drums and bass throughout, full stereo mix.')
    spec=assets.Spec(kind='music',prompt=prompt,ai=False,seed=7602168+i*5371+variation*617,
        music_model='ace_step_15',music_seconds=render,music_planner=planner,
        music_variation=variation+1,bpm=bpm,keyscale=key,meter='4',loop_mode='off',music_master=True,sound='wav').model_dump()
    while True:
        state=engine.call('http://127.0.0.1:8765/api/resources')
        if not (state['queued'] or state['running']):break
        time.sleep(5)
    print(time.strftime('%H:%M:%S'),id,variation,'target',duration,'render',render,flush=True)
    details=sound(spec,path,lambda s:print(s,flush=True))
    x,rate=sf.read(path,dtype='float32',always_2d=True)
    rms=energy(x,rate)
    quiet=quiet_regions(rms)
    print(id,'rms',round(float(np.mean(rms)),3),'quiet',json.dumps(quiet[:12]), 'warnings',details['quality']['warnings'][:3],flush=True)
    meta={'id':id,'variation':variation,'spec':spec,'details':details,'quiet':quiet}
    path.with_suffix('.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf8')

if __name__=='__main__':
    errors=[]
    for id in sys.argv[1:] or list(TICKS):
        try:compose(*selection(id))
        except Exception:
            errors.append(id)
            traceback.print_exc()
    print('failed',errors)
    sys.exit(bool(errors))
