"""Original local SDXL spell paintings and emissive ornaments for eight encounters."""
icons = ['veil1','spell21','spell31','spell42','spell52','spell62','veil7','veil8']
motifs = [
    ('violet crystal teardrop with golden filigree cap', 'a ruby eye shedding luminous amethyst tears through swirling violet stardust'),
    ('turquoise crystalline butterfly with wings of mirrored ice', 'a luminous azure butterfly reflected in broken silver mirrors, shards of ice'),
    ('golden compass rose with an elongated gilded needle', 'a huge ornate golden astronomical clock, brass gears caught in a spiral of amber fire'),
    ('ornate crimson silk bow with glowing ruby brooch', 'crimson marionette strings weaving a diamond web around a red silk bow and ruby'),
    ('single radiant gold feather with violet light', 'an angelic halo exploding into purple and golden feathers, brilliant radiant sun'),
    ('pearl inside an open iridescent blue seashell', 'a luminous white pearl suspended inside a curling electric blue wave, spray and bubbles'),
    ('bright golden crescent moon burning with vermilion flames', 'two fiery orange crescent moons in eclipse, glowing vermilion solar flares'),
    ('faceted purple diamond crystal with a brilliant star inside', 'starlight breaking through a jagged magenta rift between two shards of violet obsidian'),
]

def register(image):
    for i,(ornament,scene) in enumerate(motifs,1):
        image('vfx/omen'+str(i),2520013+i*113,
              'one '+ornament+', luminous fantasy game object, floating, centered, isolated on pure black background, black negative space, complete silhouette, exquisite luminous details, sharp focus, high contrast',
              (768,768),'light',256,'human, people, scenery, landscape, cropped, floor, shadow, white background, grid, text',False,22)
        image('skill/'+icons[i-1],2620013+i*151,
              'fantasy magic ability icon, '+scene+', one bold luminous symbol, dramatic contrast, dynamic energy trails, dark midnight blue background, close up, refined intricate digital painting',
              (768,768),None,256,'person, landscape, face, grid, collage, typography, border',False,23)

if __name__=='__main__':
    import json,sys,shutil
    from forge import ROOT,LIVE,RAW,jobs,run
    work=ROOT/'.local'/'omens21'
    work.mkdir(exist_ok=True)
    keys=['vfx/omen'+str(i) for i in range(1,9)]+['skill/'+name for name in icons]
    if sys.argv[1:]==['--publish']:
        path=ROOT/'assets-manifest.json'
        rows=json.loads(path.read_text(encoding='utf8'))
        catalog={r['id']:r for r in rows}
        for key in keys:
            name=key.split('/')[1]
            meta=json.loads((work/(name+'.json')).read_text(encoding='utf8'))
            task=jobs[key]
            assert all(task[k]==meta['task'][k] for k in ('seed','model','prompt','steps'))
            assert (work/(key+'.webp')).stat().st_size>1000
            row=catalog.setdefault(key,dict(catalog['vfx/seal1']))
            row.update(id=key,relativePath='assets/'+key+'.webp',take=name,model=task['model'],
                       seed=task['seed'],prompt=task['prompt'],metrics=meta['details'])
        for key in keys:
            name=key.split('/')[1]
            shutil.copyfile(work/(key+'.webp'),LIVE/(key+'.webp'))
            for ext in ('.json','.png'):
                shutil.copyfile(work/(name+ext),RAW/(name+ext))
        path.write_text(json.dumps(list(catalog.values()),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    else:
        for key in sys.argv[1:] or keys:
            if key not in keys:raise ValueError(key)
            run(key,jobs[key],raw=work,live=work)
