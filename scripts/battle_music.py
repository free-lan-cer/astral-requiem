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
SCORE=ROOT/'.local'/'ost17'
SCORE.mkdir(parents=True,exist_ok=True)
BRIEFS={name:(i,bpm,key,brief) for i,(name,bpm,key,brief) in enumerate(tracks)}
# Selected performances for the distributed audio. Unlisted tracks use variation zero.
SELECTED={name:4 for name in BRIEFS}
SELECTED.update(witch3=5,road5=5,witch6=5,road6=5)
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
    duration=TICKS.get(id, 4320)/60
    render=seconds or math.ceil(duration*1.16)+16
    if path.is_file() and path.with_suffix('.json').is_file():
        if json.loads(path.with_suffix('.json').read_text(encoding='utf8'))['spec']['music_seconds']==render:return
    i,bpm,key,brief=BRIEFS[id]
    opening = ('Immediate full band drop, hard drums and bass hook on beat one, relentless boss combat. '
               if id.startswith('witch') else 'Cinematic electronic score. ')
    prompt=(f'{bpm} BPM. '+opening+brief+
            '. Original instrumental, emotionally charged recurring motif, deep punchy low end, '
            'clear transients and wide stereo, continuous evolving arrangement, instrumental only.')
    if variation >= 2:
        prompt=(f'{bpm} BPM, powerful instrumental electronic action soundtrack, driving drum and bass. '
                +brief+'. Constant rhythm, full drums and bass from first beat to last, catchy instrumental hook, '
                'continuous full arrangement, crisp studio production, instrumental only.')
    structure=''
    if variation >= 3:
        prompt=(f'{bpm} BPM, full throttle instrumental cinematic industrial rock, live double kick drums, '
                'hard driving electronic metal, fast drum and bass. '+brief+
                '. Huge melodic electric guitar and bowed strings over pounding breakbeats, '
                'dramatic minor key climax, nonstop full arrangement, powerful instrumental only.')
        structure=('[Main Theme - heavy riff and double kick drums][Response - synth lead and live drums]'
                   '[Bridge - electric guitar solo][Climax - full drums and strings]')
    if variation>=4:
        planner=True
        prompt=(f'{bpm} BPM, {key}, cinematic electronic instrumental game soundtrack. '+opening+brief+
                '. Expressive harmonic progression, strong memorable original melody, lush atmospheric layers, '
                'wide stereo, clean punchy modern production, seamless energy, no vocals.')
        structure=('[Instrumental]\n[Main theme]\n[Development]\n[Climax]\n[Instrumental]')
    if variation>=5:
        prompt=(f'{bpm} BPM, {key}. Melodic drum and bass, full instrumental mix, continuous rolling '
                'drums and a soaring synthesizer theme, driving bass riff and shimmering electric guitars. '
                +brief+'. High energy from start to finish, dense full band, no vocals.')
        structure='[Instrumental]\n[Drop]\n[Instrumental solo]\n[Drop]\n[Climax]'
    spec=assets.Spec(kind='music',prompt=prompt,ai=False,seed=1793121+i*5371+variation*617,structure=structure,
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
