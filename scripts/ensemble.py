"""Arrange the isolated instruments in local ACE takes into continuous cues.
The kit is cut from the same session. Extract periodic waveforms separately
for each take so sparse renders can still carry their own tune and timbre.
"""
from functools import lru_cache
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt
from battle_music import SCORE

RATE = 48000
KIT = [('witch2-0',103.102,.19),('witch2-0',103.457,.26),
       ('witch2-0',103.812,.13),('witch4-0',30.161,.24),
       ('witch4-0',30.516,.16),('witch4-0',30.871,.17),
       ('witch3-3',68.002,.33)]

# Each pair of stage and boss songs shares a short seed phrase. The witch
# answers it with a different meter accent, bass contour and development.
PHRASES = [
    [4,7,8,9,7,4,2,0,2,4,3,2],
    [7,6,4,2,4,0,2,3,4,9,7,6],
    [0,4,9,8,7,9,7,3,2,3,4,6],
    [4,5,4,0,-1,2,0,4,7,4,3,0],
    [2,3,2,0,4,5,8,7,4,3,0,-1],
    [7,9,11,9,7,6,4,2,4,7,8,9],
    [4,2,1,0,-1,2,4,7,6,5,2,1],
    [0,1,4,5,4,7,8,4,3,2,1,0],
    [7,4,5,2,0,4,6,7,11,9,8,7],
]
ROOTS = [
    [0,5,2,6,0,3,5,4], [0,0,5,3,6,4,5,6], [0,2,5,6,3,5,0,4],
    [0,3,0,6,5,3,4,4], [0,4,5,2,3,0,1,4], [0,4,5,3,2,4,0,6],
    [0,6,3,5,0,2,6,4], [0,1,0,3,5,4,1,4], [0,5,3,6,0,2,5,4],
]
ACCENTS = [[0,3,6,10,12], [0,6,9,14], [0,3,8,10], [0,4,8,12,14],
           [0,5,8,11], [0,4,8,12], [0,3,7,10,14], [0,2,6,8,11,14], [0,6,8,10,14]]
PULSES = [[0,6,10],[0,3,8,14],[0,4,7,12],[0,3,6,10,12],[0,6,8,11],
          [0,8,12],[0,5,9],[0,3,7,8,14],[0,4,6,10,13]]

@lru_cache(None)
def kit():
    sounds=[]
    for take,at,length in KIT:
        x,r=sf.read(SCORE/(take+'.wav'),start=round(RATE*at),frames=round(RATE*length),dtype='float32')
        assert r==RATE
        x[:64]*=np.linspace(0,1,64)[:,None]
        x[-1800:]*=np.linspace(1,0,1800)[:,None]
        if len(sounds)==6:
            x=sosfilt(butter(2,3900,btype='highpass',fs=r,output='sos'),x,axis=0)
        sounds.append(x/abs(x).max())
    return sounds

@lru_cache(None)
def power_chord(root):
    # The low F# chord from the local seventh boss take.
    x,r=sf.read(SCORE/'witch7-3.wav',start=round(RATE*22.91),frames=round(RATE*1.24),dtype='float32')
    x=sosfilt(butter(3,78,btype='highpass',fs=r,output='sos'),x,axis=0)
    speed=2**(((root-42+6)%12-6)/12)
    out=np.arange(0,len(x)-1,speed)
    chord=np.stack([np.interp(out,np.arange(len(x)),channel) for channel in x.T],axis=1)
    chord=np.tanh(chord/(np.std(chord)*1.14))
    chord[:310]*=np.linspace(0,1,310)[:,None]
    return chord.astype('float32')

def voices(x):
    # Find stable pitched 125ms windows. Preserve phase and relative power of
    # the partials from each recording, rejecting noisy or silent windows.
    n=6000
    frames=x[::3*n].shape[0]-1
    mono=x[:frames*3*n].reshape(frames,3*n,2)[:,:n].mean(axis=2)
    spec=np.fft.rfft(mono*np.hanning(n),axis=1)[:,:850]
    mag=abs(spec)
    peak=mag[:,14:88].argmax(axis=1)+14
    idx=np.arange(len(peak))
    a,b,c=(mag[idx,peak+d] for d in (-1,0,1))
    freq=peak+.5*(a-c)/np.minimum(a-2*b+c,-.001)
    bins=np.clip(np.rint(freq[:,None]*np.arange(1,21)).astype(int),1,849)
    samples=spec[idx[:,None],bins]
    power=abs(samples)
    shape=power/(b[:,None]+.001)
    quality=b/(np.linalg.norm(mag,axis=1)+.001)*np.minimum(1,b/35)
    brightness=np.minimum(.65,shape[:,1:9]).sum(axis=1)
    picks=[np.argmax(quality),np.argmax(quality*(.15+brightness)),
           np.argmax(quality*(.25+shape[:,1])/(.4+shape[:,3:].sum(axis=1)))]
    result=[]
    for i in picks:
        coeff=samples[i].copy()
        coeff[1:]*=np.minimum(1,.78/(shape[i,1:]+.001))
        coeff[9:]*=np.linspace(.8,.05,11)
        table=np.fft.irfft(np.r_[0,coeff],n=2048)
        table/=np.sqrt(np.mean(table**2))+.00000001
        result.append(np.r_[table,table[0]])
    return result

def arrange(name,spec,x,seconds):
    boss=name.startswith('witch')
    menu=name in ('title','ending')
    stage=0 if menu else int(name[-1])
    rng=np.random.default_rng(spec['seed'])
    rate=RATE
    bpm=spec['bpm']
    step=15/bpm
    key,mode=spec['keyscale'].split()
    base=48+['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'].index(key)
    if base>54:base-=12
    scale=[0,2,4,5,7,9,11] if mode=='major' else [0,2,3,5,7,8,10]
    if stage==7:scale=[0,1,3,5,7,8,10]
    tables=voices(x)
    kitbank=kit()
    frames=round(seconds*rate)
    bed=np.zeros((frames,2),np.float32)
    drums=np.zeros_like(bed)
    space=np.zeros_like(bed)
    duck=np.ones(frames,np.float32)
    keys=ROOTS[stage]
    phrase=PHRASES[stage]
    def place(dst,t,data,amp,pan=0):
        pos=round(t*step*rate)
        n=min(len(data),frames-pos)
        if n<=0:return
        if data.ndim==1:data=data[:,None]
        dst[pos:pos+n]+=data[:n]*np.array([1-pan,1+pan],np.float32)*amp
    @lru_cache(384)
    def note(tone,midi,duration):
        # Modulate the sampled waveform between soft and bright registers.
        attack,release,vibrato=[(.042,.32,.001),(.006,.12,.003),(.003,.038,0),(.002,.14,0)][tone]
        t=np.arange(int(rate*(step*duration+release)))/rate
        hz=440*2**((midi-69)/12)
        phase=hz*t+(vibrato*hz/32)*np.sin(32*t)*np.minimum(1,t*4)
        if tone==1 and stage in (1,5,6,8):phase+=hz*.002*np.exp(-t*34)
        def osc(index,detune):
            z=phase*(2048*detune)%2048
            i=z.astype(int)
            table=tables[index]
            return table[i]+(z-i)*(table[i+1]-table[i])
        a=osc([0,1,2,1][tone],1)
        if tone==2:
            a=np.tanh(a*.85+osc(1,2)*.31)*1.45
            if boss:a+=.34*osc(0,.5)
        elif tone==1:
            width=.003 if stage in (2,4,6) else .006
            a=.67*a+.36*osc(0,1+width)+.23*osc(1,1-width)
            if stage in (1,3,7):a=np.tanh(a*1.5)*1.26
            if stage in (2,4):a*=.38+.88*np.exp(-6*t)
            if stage in (5,8):a+=.23*osc(2,2.002)
        elif tone==0:
            a=.58*a+.32*osc(2,.994)+.35*osc(0,1.006)
        env=np.minimum(1,t/attack)*np.clip((duration*step+release-t)/release,0,1)**2
        env*=np.exp(-t*[.22,.56,1.9,7.8][tone])
        return (env*a).astype('float32')
    def play(t,deg,octave,duration,amp,tone,pan=0):
        midi=base+scale[deg%7]+12*(deg//7+octave)
        place(space if tone in (1,3) else bed,t,note(tone,midi,duration),amp,pan)
    def hit(t,k,vol,pan=0):
        place(drums,t,kitbank[k],vol,pan)
    for bar in range(int(np.ceil(seconds/step/16))):
        start=bar*16
        part=bar//8
        section=part%8
        index=(bar//2+part//2+(2 if boss else 0))%8
        root=keys[index]
        if section in (3,6):root=keys[(bar+3)%8]
        if bar==0:root=0
        peak=section in (2,5,7) or start*step>seconds-18
        air=section in (3,6) and bar%8<4 and not peak
        force=(.43 if name=='ending' else .66) if menu else 1. if boss else .87
        if air:force*=.72
        kicks=ACCENTS[stage] if boss else ACCENTS[(stage+3)%9]
        if air:kicks=[0,10]
        if menu:kicks=[0,8,11] if bar%2 else [0,6,10]
        for i in kicks:
            hit(start+i,5 if stage%2 else 0,.58*force)
            hit(start+i,0 if stage%2 else 5,.19*force)
            pos=round((start+i)*step*rate)
            n=min(frames-pos,6800)
            if n>0:duck[pos:pos+n]*=np.linspace(.45,1,n)
        for i in ([8] if air or (menu and not peak) else [4,12]):
            hit(start+i,1,.46*force)
            hit(start+i+.034,3,(.38 if boss else .21)*force,-.12)
        for i in range(0,16,4 if air else 2):
            hit(start+i,2 if i%4==0 else 4,(.22 if i%4 else .115)*force*rng.uniform(.8,1.07),.32 if i%4 else -.28)
        if bar%4==3 and not menu:
            for i in ([10,11,13,14,15,15.5] if bar%8==7 else [11,14,15]):
                hit(start+i,3,.27*force*(i-7)/8,(i-12)*.12)
        if bar%8==0 or (boss and bar%4==0):hit(start,6,.50*force)
        if boss and not air and (stage in (1,3,5,7,8) or peak):
            for i in ([0,6,10] if stage in (3,7,8) else [0,8]):
                chord=power_chord(base+scale[root%7])[:int((5 if i else 7)*step*rate)].copy()
                chord[-3000:]*=np.linspace(1,0,3000)[:,None]
                place(bed,start+i,chord,.124 if i==0 else .085,(-.22 if i else .18))
        # A low broken pedal and offbeat fifths leave room for the kick.
        bass=[0,6,10] if air or menu else sorted(set(kicks+[2,8,12]+([5,13] if peak else [])))
        for j,i in enumerate(bass):
            deg=root+(4 if i in (5,13) else 7 if i==14 else 0)
            length=(bass+[16])[j+1]-i
            play(start+i,deg,-1,min(3.8,length-.12),.132*force,2)
        for j,deg in enumerate([root,root+4,root+9]):
            play(start,deg,0,15.7,.042 if not menu else .048,0,[-.38,.47,-.1][j])
        if not air and (stage not in (1,4,6) or peak) and (not menu or peak):
            pattern=[0,4,9,7,4,2,7,9] if stage%2 else [7,2,4,9,7,4,2,4]
            for i in range(0,16,1 if peak and boss else 2):
                play(start+i,root+pattern[(i+bar+stage)%8],1,1.7,.036 if boss else .03,3,(-1)**(i//2)*.48)
        # Motif, reply, inverted bridge, then a harmonised final statement.
        rhythm=PULSES[(stage+part//2+int(boss)*3)%9]
        if menu:rhythm=[0,6,12] if bar%2 else [0,9]
        if air:rhythm=[0,9]
        if bar%4==3:rhythm=[0,5,8]
        if bar%8==7:rhythm=[0,6]
        for j,i in enumerate(rhythm):
            p=phrase[(4*(bar%4)+j+(3 if boss else 0)+part//4)%len(phrase)]
            if boss and stage in (1,2,4,6):p=9-p
            if section in (3,4):p=7-p
            if i==0:p=min(range(root-7,root+11),key=lambda k:abs(p-k)+(0 if (k-root)%7 in (0,2,4) else 4))
            d=(rhythm+[16])[j+1]-i
            dur=d*(.92 if i==0 or air else .76)
            play(start+i,p,1,dur,.103 if boss else .084,1,.065)
            if peak and (i==0 or j%2):play(start+i,p-2,1,dur,.042,0,-.35)
            if boss and not air and j==0:play(start+i,p,0,dur,.061,1,-.18)
    note.cache_clear()
    # Stereo delay follows tempo. Short reflections diffuse the dry instruments.
    mix=bed+space
    for shift,gain in [(3,.24),(6,.115),(9,.065)]:
        n=round(step*rate*shift)
        mix[n:]+=space[:-n,::-1]*gain
    for delay in [.031,.048,.072,.103,.139,.181,.232,.317,.49]:
        n=round(rate*delay)
        mix[n:]+=mix[:-n,::-1]*(.086*np.exp(-delay*3))
    mix*=duck[:,None]
    mix+=drums
    mix=np.tanh(mix*1.46)
    return mix
