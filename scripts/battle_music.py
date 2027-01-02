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
SELECTED={name:6 for name in BRIEFS}
SELECTED.update(witch2=7,witch7=7,road4=7,road5=7)
SELECTED.update(witch6=8,witch3=8,witch5=8,witch1=8,road1=8,road6=8)
SOUNDTRACK={
    'title':'Expansive cinematic post rock, intimate felt piano over shimmering e-bow guitar, distant strings and deep pulsing drums, starlight on a still lake',
    'road1':'Night flight, melodic liquid drum and bass, rippling electric piano chords answered by a yearning solo viola and punchy rolling breaks',
    'witch1':'Orchestral breakbeat and progressive rock, dramatic bowed cello ostinato, soaring electric guitar response, sharp snare and enormous tom fills',
    'road2':'Icy atmospheric jungle, glistening vibraphone, icy chopped piano echoes, floating string harmonics above a tight syncopated kit',
    'witch2':'Neurofunk, mirror-like stereo call and response between biting synth bass and glass marimba over rapid complex breaks',
    'road3':'Mechanical progressive electronica with precision drums, ticking metal percussion, arpeggiated analogue sequences, tense low strings',
    'witch3':'Industrial symphonic metal, crushing syncopated guitar riff, double kicks and metallic percussion, soaring strings and a blazing guitar solo',
    'road4':'Theatrical dark cinematic breaks, pizzicato string ensemble, haunted music box and a low clarinet melody over heavy drums',
    'witch4':'Frenzied baroque rock, harpsichord counterpoint, restless solo violin, churning distorted guitar and live snare rolls',
    'road5':'Luminous progressive trance, broad suspended chords, soaring slide guitar and glittering layered arpeggios over racing percussion',
    'witch5':'Euphoric melodic drum and bass with an immense anthemic string section, driving sub bass and two harmonized guitar leads',
    'road6':'Underwater liquid funk, flowing harp harmonics, resonant bass guitar, echoing piano and richly layered fast drum breaks',
    'witch6':'Turbulent cinematic jungle, breakneck rolling drums, waves of filtered reese bass, impassioned cello solo with stormy orchestral chords',
    'road7':'Eastern cinematic rock, thunderous hand drums, plucked zither rolls and cascading electric guitar ostinato over a nimble bass line',
    'witch7':'Blazing progressive metal, galloping double kick, interlocked low guitar riffs, bright lyrical violin theme over pounding toms',
    'road8':'Apocalyptic orchestral electronica, low brass ostinato, foreboding bells, relentless layered drum breaks, dark swelling string counterpoint',
    'witch8':'Epic symphonic metal and drum and bass fusion, immediate colossal guitar riff, virtuosic live drums, sweeping string orchestra and a tragic heroic final guitar solo',
    'ending':'Cinematic sunrise, emotional post rock, soft piano and wistful solo cello swelling into radiant layered guitars and warm live drums',
}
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
    if variation>=7 and id.startswith('road'):render+=30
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
    if variation>=6:
        prompt=(f'{bpm} BPM, {key}. '+SOUNDTRACK[id]+'. '+opening+
            'Full instrumental arrangement, continuous rhythm and evolving harmony, memorable original theme, '
            'dynamic stereo studio mix, instrumental only, no vocals.')
        structure='[Instrumental]\n[Main theme]\n[Instrumental solo]\n[Development]\n[Climax]'
    if variation>=7:
        prompt='Immediate full-band impact. '+prompt+' Driving syncopated drums throughout, big bass, full energy first bar.'
        structure='[Drop]\n[Instrumental]\n[Instrumental solo]\n[Drop]\n[Climax]'
    if variation>=8:
        style={
            'witch6':'melodic metalcore, oceanic post-metal, churning heavily distorted rhythm guitars and a flood of rapid double bass drums, atmospheric soaring tremolo lead',
            'witch3':'industrial metal, syncopated distorted guitar riff, relentless double pedal metal drum kit, mechanical sound design, intricate shredding electric guitar solo',
            'witch5':'liquid drum and bass, euphoric melodic jungle, massive rolling drum breaks, radiant wall of synthesizers, warm Reese bass, breathless drum fills',
            'witch1':'progressive rock, instrumental guitar rock, distorted electric guitar solo, live drums, bright cymbals, exciting fast paced rock riff',
            'road1':'melodic drum and bass, racing breakbeats, rich sub bass, shimmering electric piano chords and luminous guitar',
            'road6':'atmospheric jungle, liquid funk, waterfall of rapid drum breaks, clean rolling bass, oceanic ambient pads',
        }
        prompt=(style.get(id,SOUNDTRACK[id])+f', {bpm} BPM, {key}, fast, powerful, instrumental, high energy, polished modern production')
        structure='[Instrumental]\n[Instrumental]\n[Instrumental Solo]\n[Instrumental]'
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
