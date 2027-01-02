"""Generate original enemy art using installed local-llm-asset models. Stage before publishing."""
from spells import ENEMIES

bosses = dict(
    iris='raven queen, flowing violet hair, bright scarlet eyes, black lace veil, black feather wings with crimson eye markings, golden thorns diadem, holding a huge red jeweled eye, amethyst velvet dress',
    frost='glacial empress, flowing turquoise hair, diamond tiara, cobalt blue satin dress with silver filigree, translucent butterfly wings of faceted azure crystal, holding a mirror',
    dial='clockwork empress, long copper ponytail, amber eyes, black military coat dress, bronze clock dial halo, golden brass mechanical wings of gears, holding an ornate pendulum',
    doll='porcelain puppeteer, black twin drill curls, ruby eyes, large red hair bows, elaborate scarlet and black lace bell dress, floating crimson silk ribbons, holding a golden marionette controller',
    vesper='fallen seraph, dark skin, silver hair flowing upwards, gold eyes, crown of stars, dark plum dress with gold embroidery, four outstretched purple angel wings with glowing gold tips',
    abyss='queen of the abyss, deep blue hair flowing like water, luminous aqua eyes, ornate jellyfish headdress, black pearl, sapphire and turquoise frilled gown with translucent bioluminescent tendrils',
    sol='solar warrior queen, flame red hair, golden eyes, black and vermilion samurai dress with golden armor, blazing phoenix wings, gold sunburst crown, holding a burning katana',
    void='no humans, gigantic floating mechanical eldritch deity, obsidian armored sphere, single radiant red central eye, enormous gilded spiked crown, sharp black metallic wings, crimson crystal blades, gold filigree, symmetrical')
minions = dict(
    mote='plump violet bat imp with a single glowing pink eye and tiny curled gold horns',
    facet='tiny sapphire butterfly fairy, crystal blue wings and silver tiara',
    gear='round brass owl, luminous turquoise lenses for eyes, mechanical golden wings',
    string='red velvet haunted rag doll with twin ribbon bows, porcelain mask and tiny dark wings',
    phoenix='purple phoenix chick with sweeping lavender wings and golden flame crest',
    jelly='cute luminous turquoise jellyfish with violet tendrils and bright yellow eyes',
    ember='vermilion fox cub with three fiery tails and gold bells',
    night='black baby wyvern with curving gold horns and red crystalline wings',
    sentinel='amethyst armored skull with ivory fangs, purple crystal wings and a glowing pink eye',
    sphinx='roaring cobalt lion with a majestic ice crystal mane and silver crown',
    scarab='emerald clockwork beetle with massive gold pincers and intricate bronze plating',
    mask='sinister porcelain harlequin mask, red jester hat with gold bells, black curling ribbons',
    gryphon='imperial golden griffin with violet plumes, spread wings and gold breastplate',
    kraken='dark purple kraken with a bone mask and many curling teal tentacles',
    fenrir='winged scarlet wolf with black armor, gold trim and flaming red mane',
    reaper='obsidian horned demon skull knight with skeletal wings and a glowing crimson core')
minions.update({('scout' if i<8 else 'warden')+str(1+i%8): desc
                for i,desc in enumerate(ENEMIES)})
roster=[*bosses,*minions]
retakes={
    'ember':(851710,'small flying vermilion fox spirit, gold bells, scarlet flames, three tails, cute face'),
    'warden1':(851711,'floating silver shield with a single red eye jewel, black bat wings, gold and purple spikes'),
    'fenrir':(851712,'winged red wolf, fiery mane, black armor with gold trim, glowing orange eyes'),
    'kraken':(851713,'violet kraken, skull mask, curling turquoise tentacles, glowing eyes'),
    'gear':(851714,'cute round bronze mechanical owl, brass wings, blue gemstone eyes'),
    'night':(135403,'black dragon hatchling, cute, glowing red eyes, crimson bat wings, golden horns'),
    'string':(135404,'single gothic doll, chibi, twin tails, black hair, red frilly dress, floating, bat wings, red eyes'),
}

def register(image):
    for i,(name,desc) in enumerate(bosses.items()):
        who='1girl, solo, original, adult, '+desc if name!='void' else desc
        image('sprite/'+name,928203+137*i,who+', full body, floating, symmetrical, beautiful, expressive eyes, vibrant colors, fantasy anime character, cel shading, white background, simple background, isolated on white',
              (960,1024),'white',832,'cropped, shadow, scenery, feet out of frame, ground, multiple',steps=25)
    for i,(name,desc) in enumerate(minions.items()):
        if name in retakes:
            seed,desc=retakes[name]
            image('sprite/'+name,seed,'solo, one '+desc+', fantasy RPG, front view, symmetrical, full body, centered, vibrant colors, cel shading, simple background, isolated on white, white background',
                  (832,832),'white',384,'cropped, ground, shadow, grid, multiple, text',steps=23)
            continue
        image('sprite/'+name,479104+191*i,'no humans, solo, one '+desc+', flying, intricate gold trim, vivid colors, bold outlines, symmetrical, front view, cute fantasy monster, cel shading, full body, white background, isolated on white, simple background',
              (832,832),'white',384,'cropped, shadow, ground, multiple, scenery, character sheet, grid',steps=21)

if __name__=='__main__':
    import sys, shutil, json
    from forge import ROOT, LIVE, RAW, run, jobs
    work=ROOT/'.local'/'bestiary2'
    if sys.argv[1:]==['--publish']:
        manifest=ROOT/'assets-manifest.json'
        rows=json.loads(manifest.read_text(encoding='utf8'))
        for name in roster:
            key='sprite/'+name
            task=jobs[key]
            meta=json.loads((work/(name+'.json')).read_text(encoding='utf8'))
            if any(meta['task'][k]!=task[k] for k in ('seed','prompt','steps','model')):
                raise ValueError('Outdated sprite render: '+name)
            row=next(r for r in rows if r['id']==key)
            row.update(prompt=task['prompt'],model=task['model'],seed=task['seed'],metrics=meta['details'])
        for name in roster:
            for ext in ['.png','.json']:
                shutil.copyfile(work/(name+ext),RAW/(name+ext))
            shutil.copyfile(work/'sprite'/(name+'.webp'),LIVE/'sprite'/(name+'.webp'))
        manifest.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    else:
        for name in sys.argv[1:] or roster:
            key='sprite/'+name
            # Never reuse old pixels when the seed or design changes.
            record=work/(name+'.json')
            if record.exists():
                old=json.loads(record.read_text(encoding='utf8'))['task']
                if any(old[k]!=jobs[key][k] for k in ('seed','prompt','model','steps')):
                    candidate=work/str(jobs[key]['seed'])
                    candidate.mkdir(exist_ok=True)
                    run(key,jobs[key],raw=candidate,live=candidate)
                    for ext in ('.png','.json'):
                        shutil.copyfile(candidate/(name+ext),work/(name+ext))
                    shutil.copyfile(candidate/(key+'.webp'),work/(key+'.webp'))
                    continue
            run(key,jobs[key],raw=work,live=work)
