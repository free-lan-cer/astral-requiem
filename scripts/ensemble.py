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

# Eight-bar bass progressions, with the menu in row zero. Pitches are scale
# degrees. The upper voices are voiced independently within a narrow register.
ROOTS = [
    [0,5,2,3,0,5,3,1], [0,5,3,6,0,2,5,3], [0,3,5,2,3,5,0,6],
    [0,0,5,1,0,3,5,6], [0,5,3,1,5,2,3,4], [0,3,5,1,3,0,1,5],
    [0,3,6,5,3,5,2,0], [0,1,0,5,3,1,5,4], [0,5,3,0,5,3,6,4],
]
# Each two-bar call has space for the tail to ring into the next chord.
# The answer uses a separate contour, then shifts register in the bridge.
LINES = [
    [(0,4,9),(11,8,3),(15,7,12),(28,4,3)],
    [(0,8,5),(6,9,3),(10,4,11),(24,2,6)],
    [(0,7,9),(12,4,5),(18,8,3),(21,9,9)],
    [(0,4,12),(14,5,2),(16,4,4),(22,0,7)],
    [(2,2,6),(10,4,2),(13,8,7),(22,7,6)],
    [(0,9,11),(12,11,2),(15,8,9),(26,7,4)],
    [(0,4,13),(15,2,4),(20,1,8)],
    [(0,7,4),(6,8,2),(9,4,13),(24,5,3),(28,4,2)],
    [(0,7,10),(12,11,3),(16,9,5),(22,4,8)],
]
BREAKS = [
    [(0,10),(0,7,10)], [(0,10),(0,6,11)], [(0,10),(0,9,14)],
    [(0,6,10),(0,3,10)], [(0,7),(0,10,13)], [(0,10),(0,6,10,15)],
    [(0,9),(0,3,10)], [(0,3,10),(0,6,9,14)], [(0,6,10),(0,7,10,15)],
]

def arrange(name,spec,x,seconds):
    boss=name.startswith('witch')
    menu=name in ('title','ending')
    stage=0 if menu else int(name[-1])
    rng=np.random.default_rng(spec['seed'])
    step=15/spec['bpm']
    key,mode=spec['keyscale'].split()
    base=48+['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'].index(key)
    if base>54:base-=12
    scale=[0,2,4,5,7,9,11] if mode=='major' else [0,2,3,5,7,8,10]
    if stage==7:scale=[0,1,3,5,7,8,10]
    tables=voices(x)
    # Tune the kit separately for each encounter. Keep the sub kick centered.
    speed=[.88,.96,1.12,.84,.91,1.05,.82,.95,.87][stage]*(.96 if boss else 1.)
    bank=[]
    for k,sample in enumerate(kit()):
        positions=np.arange(0,len(sample)-1,1 if k==0 else speed)
        bank.append(np.stack([np.interp(positions,np.arange(len(sample)),ch)
                              for ch in sample.T],axis=1).astype('float32'))
    frames=round(seconds*RATE)
    drums=np.zeros((frames,2),np.float32)
    keys=np.zeros_like(drums)
    sub=np.zeros_like(drums)
    pads=np.zeros_like(drums)
    duck=np.ones(frames,np.float32)
    roots=ROOTS[stage]
    def at(t):return round(t*step*RATE)
    def pitch(degree):return base+scale[degree%7]+12*(degree//7)
    def place(dst,t,data,amp,pan=0):
        pos=at(t)
        n=min(len(data),frames-pos)
        if n<=0:return
        if data.ndim==1:data=data[:,None]
        dst[pos:pos+n]+=data[:n]*np.array([1-pan,1+pan],np.float32)*amp

    @lru_cache(192)
    def voice(tone,midi,duration):
        # A quiet, rounded fundamental stays under the changing harmonics of
        # the local performance. No octave hopping on alternate bass beats.
        attack,tail=[(.21,.91),(.009,.57),(.008,.066),(.003,.34)][tone]
        t=np.arange(at(duration)+round(tail*RATE))/RATE
        hz=440*2**((midi-69)/12)
        phase=t*hz
        def osc(i,d):
            z=(phase*d*2048)%2048
            k=z.astype(np.int32)
            a=tables[i]
            return a[k]+(z-k)*(a[k+1]-a[k])
        fundamental=np.sin(phase*2*np.pi)
        if tone==0:
            # Wide string bed with separate left and right beating rates.
            wave=np.stack([.46*osc(0,.997)+.35*osc(1,1.005)+.22*osc(2,1.001),
                           .46*osc(0,1.003)+.35*osc(1,.995)+.22*osc(2,.999)],axis=1)
            wave*=1+.14*np.sin(3*t[:,None]+midi)
        elif tone==1:
            # Glass hammer transient, dark body and a lingering stereo tail.
            ring=np.exp(-t*(4 if stage in (2,4,6) else 2.4))
            wave=.52*fundamental+.33*osc(0,1.002)+.2*osc(2,.998)
            wave+=ring*(.24*osc(1,2.003)+.14*np.sin(phase*2*np.pi*3.005))
            wave*=.51+.68*np.exp(-t*3)
        elif tone==2:
            growl=np.tanh(.84*osc(1,2.011)+.69*osc(2,1.986)+.48*osc(0,3.002))
            wave=.96*fundamental+(.49 if boss else .32)*growl
            wave+=.20*np.sin(phase*4*np.pi+.4*np.sin(t*6))
        else:
            wave=(.49*osc(0,1)+.41*osc(2,2.002))*np.exp(-t*9.5)
        env=np.minimum(1,t/attack)*np.clip((duration*step+tail-t)/tail,0,1)**2
        return (wave*(env[:,None] if wave.ndim==2 else env)).astype('float32')

    def play(dst,t,degree,duration,amp,tone,pan=0):
        place(dst,t,voice(tone,pitch(degree),duration),amp,pan)
    def hit(t,k,v,pan=0):place(drums,t,bank[k],v,pan)
    bars=int(np.ceil(seconds/(step*16)))
    for bar in range(bars):
        s=bar*16
        section=bar//8
        block=bar%8
        end=bar>=bars-12
        lift=section%4 in (1,3) or end
        half=menu or (section%4==2 and block<4 and not end)
        if stage in (4,8) and section%4==0:half=True
        if not boss and stage in (1,3,6) and section%3==0:half=True
        root=roots[(bar//2+2*(section//2)+int(boss)*4)%8]
        if bar<2:root=0
        if end and not menu and bars-bar<=2:root=0
        if bar%2==0:
            # Keep the inner notes in place when the bass descends. The
            # suspended ninth replaces the third in the darker movements.
            chord=[0,4,6,9] if root in (1,4) else [0,4,8,9]
            if stage in (2,5,6) and root in (0,3,5):chord=[2,4,6,8]
            for j,d in enumerate(chord):
                degree=root+d
                if j<2 and degree>7:degree-=7
                if j>=2 and degree>12:degree-=7
                play(pads,s,degree,31,.067 if not menu else .084,0,[-.22,.22,-.4,.4][j])
            if boss and (stage in (1,3,5,7,8) or lift):
                guitar=power_chord(pitch(root))
                for off,pan in [(0,-.45),(.15,.45)]:
                    chord=guitar[:min(at(14),len(guitar))].copy()
                    chord[-11000:]*=np.linspace(1,0,11000)[:,None]
                    place(pads,s+off,chord,.097 if not half else .07,pan)
            contour=LINES[stage]
            for j,(offset,deg,duration) in enumerate(contour):
                if block==6 and j>1:continue
                if block==2:deg=9-deg if j<2 else deg-2
                if block==4:deg+=2 if j<2 else -2
                if block==6:deg=[4,0][j]
                if section%4==2:deg=7-deg
                if boss and block in (2,4):deg+=2
                if boss and j==1:offset-=2
                if boss and section%3==1 and j==2:offset+=1
                if (section//4)%2 and j>0:deg=8-deg
                if section%4==3 and block==4:deg+=2
                if j==0 or duration>=7:
                    deg=min((root+k for k in range(-14,16) if k%7 in (0,2,4,1)),key=lambda v:abs(v-deg))
                if menu and j==1 and block in (0,4):continue
                play(keys,s+offset,deg+7,duration,.154 if not menu else .173,1,-.08)
                if lift and duration>=7:play(keys,s+offset+.06,deg,duration,.087,1,.3)
        # Slow syncopated sub phrases sit across the backbeat. Articulation
        # and the drum break change independently every four bars.
        rhythm=[(0,15.9)] if half else [(0,9.65),(10,5.85)]
        if bar%2 and not menu:rhythm=[(0,6.7),(7,8.85)]
        if boss and block in (3,7):rhythm=[(0,5.8),(6,3.8),(10,3.8),(14,1.87)]
        for off,length in rhythm:
            degree=root-7
            if pitch(degree)>39:degree-=7
            if off==14:degree+=4
            play(sub,s+off,degree,length,.225 if not menu else .148,2)
        force=(.38 if name=='ending' else .65) if menu else 1. if boss else .86
        if half and not menu and section>0:force*=.85
        kicks=BREAKS[stage if boss else (stage+2)%9][(bar+section)%2]
        if half:kicks=(0,11) if bar%2 else (0,6)
        if menu and not lift:kicks=(0,)
        if block==7 and boss:kicks=(0,6,10,14)
        for i in kicks:
            hit(s+i,0,.82*force)
            hit(s+i,5,.27*force)
            pos=at(s+i)
            n=min(frames-pos,round(RATE*.185))
            if n>0:duck[pos:pos+n]=1-.68*np.linspace(1,0,n)**2
        for i in ([8] if half else [4,12]):
            hit(s+i,1,(.46 if boss else .37)*force)
            hit(s+i+.055,3,(.34 if boss else .25)*force,-.19)
        if not menu:
            for i in ([3,7,11,15] if lift else [7,15]):
                hit(s+i+.035,1,rng.uniform(.045,.115)*force,(-1)**bar*.27)
        for i in range(0,16,4 if menu and not lift else 2):
            hit(s+i+rng.uniform(0,.045),2 if i%4 else 4,(.132 if i%4 else .068)*force*rng.uniform(.78,1.09),.42 if i%4 else -.32)
        if block==0:hit(s,6,.49*force)
        if block==7 and not menu:
            for i in (13,14.5,15,15.5):hit(s+i,3,.068*force*(i-12),.25)
        if not half or lift:
            for j,i in enumerate(([2,5,10,14] if stage%2 else [3,6,9,14])):
                if (j+bar)%3==0 and not lift:continue
                degree=root+[4,8,9,4,7,4,8,7][(j+stage+bar//2)%8]
                play(keys,s+i,degree+7,2,.061 if lift else .039,3,(-1)**j*.54)
    voice.cache_clear()
    def low(data,hz):
        return sosfilt(butter(2,hz,fs=RATE,output='sos'),data,axis=0).astype('float32')
    pads=low(pads,2400 if boss else 1750)
    keys=low(keys,2900 if stage in (2,4,5) else 2350)
    sub=low(sub,610 if boss else 355)
    for offset,gain in [(3,.29),(6,.13),(9,.065)]:
        n=at(offset)
        pads[n:]+=keys[:-n,::-1]*gain
    pads+=keys
    del keys
    for delay in (.039,.061,.086,.121,.157,.219,.288,.394,.526,.68):
        n=round(RATE*delay)
        pads[n:]+=pads[:-n,::-1]*(.106*np.exp(-delay*2.4))
    pads*=.45+.55*duck[:,None]
    pads+=sub*duck[:,None]
    return np.tanh((pads+drums)*1.35)
