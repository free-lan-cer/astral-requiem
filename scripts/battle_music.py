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
SCORE=ROOT/'.local'/'ost8'
SCORE.mkdir(parents=True,exist_ok=True)
BRIEFS={name:(i,bpm,key,brief) for i,(name,bpm,key,brief) in enumerate(tracks)}
# Selected performances for the distributed audio. Unlisted tracks use variation zero.
SELECTED={'witch1':1,'witch4':3,'witch5':2,'witch6':3,'road8':1,'witch8':3}
def picks():
    path=SCORE/'takes.json'
    return json.loads(path.read_text()) if path.exists() else {}

def selection(arg):
    name,_,var=arg.partition('-')
    return name,int(var) if var else picks().get(name,SELECTED.get(name,0))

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
    render=seconds or math.ceil(duration*1.16)+13
    if path.is_file() and path.with_suffix('.json').is_file():
        if json.loads(path.with_suffix('.json').read_text(encoding='utf8'))['spec']['music_seconds']==render:return
    i,bpm,key,brief=BRIEFS[id]
    prompt=(f'{bpm} BPM, full throttle instrumental Japanese arcade soundtrack, '
            'virtuosic melodic speed rock and driving drum and bass. '+brief+
            '. Heartfelt soaring lead melody, aching minor-key harmonies, powerful syncopated bass, '
            'crisp fast live drums from the first bar, brilliant stereo mix. '
            +('Intense boss battle, rising counterpoint and dazzling solo climax. ' if id.startswith('witch') else
              'Exhilarating flight, dramatic key changes and sweeping instrumental hooks. ')+
            'Nonstop rhythmic energy and full arrangement throughout, original composition, instrumental only.')
    spec=assets.Spec(kind='music',prompt=prompt,ai=False,seed=9612549+i*5371+variation*617,
        music_model='ace_step_15',music_seconds=render,music_planner=planner,
        music_variation=variation+1,bpm=bpm,keyscale=key,meter='4',loop_mode='off',music_master=True,sound='wav').model_dump()
    while True:
        state=engine.call(engine.COMFY+'/queue')
        if not (state['queue_running'] or state['queue_pending']):break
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
