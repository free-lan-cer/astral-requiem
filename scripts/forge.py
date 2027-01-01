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
from recipes import jobs

RAW = ROOT/'.local'/'originals'
LIVE = ROOT/'public'/'assets'
RAW.mkdir(parents=True,exist_ok=True)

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
            img = assets.cutout(img,task['cut']=='light')
            # The Forge border matte leaves enclosed white areas inside rings,
            # joints and wings. Keep the skin and hair of the guide opaque.
            if task.get('cut')=='white' or id.startswith(('sprite/scout','sprite/warden','sprite/panel','vfx/seal')) or id in ('vfx/prism','vfx/petal','vfx/flare','vfx/wing','vfx/moon','sprite/iris','sprite/dial','sprite/doll','sprite/void','title/guardian1',
                      'sprite/abyss','sprite/gryphon','sprite/scarab','sprite/reaper','sprite/sol','sprite/fenrir'):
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
