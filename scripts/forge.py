"""Run with local-llm-asset's venv and -B. Use the existing local ComfyUI queue.
Only game files and .local/ are written by this client. No model downloads.
"""
from pathlib import Path
import sys, json, time, traceback
import numpy as np
ROOT = Path(__file__).resolve().parents[1]
FORGE = ROOT.parent / 'local-llm-asset'
sys.path.insert(0, str(FORGE))
import engine, assets
from PIL import Image
from scipy import ndimage
from recipes import jobs

RAW = ROOT/'.local'/'originals'
LIVE = ROOT/'public'/'assets'
RAW.mkdir(parents=True,exist_ok=True)

def sprite_matte(source, name):
    """Keep the Forge border cut. Key only flat background pockets between limbs.
    A global luminance key punches holes in faces, pearls and bright feathers.
    """
    rgba = np.array(assets.cutout(source,False))
    rgb = np.asarray(source,dtype=np.int16)
    border = np.vstack([rgb[0],rgb[-1],rgb[:,0],rgb[:,-1]])
    paper = np.median(border,axis=0).astype(np.int16)
    delta = np.abs(rgb-paper).max(2)
    # A nearly uniform patch matching the paper must have an interior and area.
    # Isolated glints and thin embroidery stay opaque even when pure white.
    core = (delta<=6) & (rgb.min(2)>=235)
    if name=='sprite/vesper':
        # The paper between the lower feathers is brighter than the corners.
        core |= (rgb.min(2)>249)&(np.indices(core.shape)[0]>495)
    labels,n = ndimage.label(core)
    sizes = np.bincount(labels.ravel(),minlength=n+1)
    keep = (sizes>=64)
    keep[0] = False
    holes = ndimage.binary_propagation(keep[labels],mask=(delta<=14)&(rgb.min(2)>227))
    # Cloudy paper can vary from grey to white along an outside edge.
    exterior = (delta<=23)&(rgb.min(2)>214)&(np.ptp(rgb,axis=2)<14)
    rim = np.zeros_like(exterior)
    rim[[0,-1],:] = True
    rim[:,[0,-1]] = True
    holes |= ndimage.binary_propagation(rim & exterior,mask=exterior)
    fade = ndimage.gaussian_filter(holes.astype(np.float32),.62)
    rgba[:,:,3] = np.minimum(rgba[:,:,3],np.rint(255*(1-fade))).astype(np.uint8)
    if name=='sprite/abyss':
        # The pearl crown in this painting contains pure white reflections.
        # Protect the inside of the dome, leaving its outer fringe feathered.
        y,x=np.ogrid[:source.height,:source.width]
        dome=((x-451)/141)**2+((y-164)/129)**2<1
        rgba[dome,3]=255
        # The floating pearls are separate from the body. Keep their white caps.
        for cx,cy,r in [(714,170,21),(210,260,19),(104,358,12),(814,372,18),(114,468,20),(737,550,15),(215,860,34),(746,920,35)]:
            rgba[(x-cx)**2+(y-cy)**2 < r*r,3]=255
    return Image.fromarray(rgba)

def run(id, task, *, raw=RAW, live=LIVE):
    path = live/(id + ('.webp' if task['type']=='image' else '.ogg'))
    path.parent.mkdir(parents=True,exist_ok=True)
    base = raw if task['type']=='image' else raw/'audio8'
    base.mkdir(exist_ok=True)
    original = base/path.name
    meta = base/(path.stem+'.json')
    print(time.strftime('%H:%M:%S'), id, flush=True)
    if task['type']=='image':
        original = original.with_suffix('.png')
        if not original.exists():
            graph = engine.workflow(task['prompt'], task['negative'], *task['size'],
                                    task['seed'], task['steps'], checkpoint=task['model'])
            img = engine.render(graph)
            img.save(original)
        else:
            img = Image.open(original).convert('RGB')
        if task.get('cut'):
            roster = task['cut']=='white' and id.startswith('sprite/')
            img = sprite_matte(img,id) if roster else assets.cutout(img,task['cut']=='light')
            if id.startswith('vfx/omen'):
                # Remove stray studio lighting and fade the edge of the bloom.
                rgba=np.array(img)
                y,x=np.mgrid[-1:1:complex(img.height),-1:1:complex(img.width)]
                fade=np.clip((1-np.hypot(x,y))/.22,0,1)
                if id in ('vfx/omen1','vfx/omen4','vfx/omen8'):
                    fade*=np.clip((np.ptp(rgba[:,:,:3],axis=2).astype(float)-12)/58,0,1)
                if id=='vfx/omen2':
                    fade*=np.clip((.62-np.hypot(x,y))/.10,0,1)
                rgba[:,:,3]=(rgba[:,:,3]*fade).astype(np.uint8)
                img=Image.fromarray(rgba)
            # The Forge border matte leaves enclosed white areas inside rings,
            # joints and wings. Keep the skin and hair of the guide opaque.
            if not roster and (id.startswith(('sprite/panel','vfx/seal')) or id in ('vfx/prism','vfx/petal','vfx/flare','vfx/wing','vfx/moon','title/guardian1')):
                rgba = np.array(img)
                floor = rgba[:,:,:3].min(axis=2).astype('float32')
                key = np.clip((252-floor)/9 if id=='title/guardian1' else (236-floor)/33,0,1)
                rgba[:,:,3] = np.minimum(rgba[:,:,3],key*255).astype('uint8')
                img = Image.fromarray(rgba)
            bbox = img.getbbox()
            if bbox:
                img = img.crop(bbox)
        if task.get('limit'):
            img.thumbnail((task['limit'],)*2,Image.Resampling.LANCZOS)
        img.save(path, quality=94,method=5)
        details = {'width':img.width, 'height':img.height}
    else:
        from ace_audio import sound as music
        from neural_audio import sound as effect
        spec = assets.Spec(**task['spec']).model_dump()
        sound = music if task['type']=='bgm' else effect
        details = sound(spec, original, lambda s:print(s,flush=True))
        # The mastering step installs the final mix.
    meta.write_text(json.dumps(dict(task=task,details=details),ensure_ascii=False,indent=2),encoding='utf8')

if __name__=='__main__':
    failures = []
    for name in sys.argv[1:] or jobs:
        task = jobs[name]
        path = LIVE/(name + ('.webp' if task['type']=='image' else '.ogg'))
        base = RAW if task['type']=='image' else RAW/'audio8'
        if (path if task['type']=='image' else base/path.name).is_file() and (base/(path.stem+'.json')).is_file():
            continue
        try:
            while True:
                state = engine.call(engine.COMFY+'/queue')
                if not (state['queue_running'] or state['queue_pending']):break
                time.sleep(3)
            run(name,task)
        except Exception:
            failures.append(name)
            traceback.print_exc()
    print('failed',failures,flush=True)
    sys.exit(bool(failures))
