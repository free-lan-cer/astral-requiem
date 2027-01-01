"""Campaign sprite and per-spell illustrations using the installed Asset Forge."""
def register(image,white):
    for i,subject in enumerate([
        'purple moth with enormous red eye markings on dark wings',
        'ice blue flying manta ray with crystalline horns',
        'brass pocket watch beetle with emerald clockwork wings',
        'flying crimson wind-up rabbit doll with golden key',
        'violet cosmic hummingbird carrying a fallen star',
        'round blue striped pufferfish ghost, big luminous eyes',
        'small red three tailed fire fox head with gold markings',
        'black flying bat with crescent wings and a violet gem',
        'floating shield with a glaring red eye surrounded by black bat wings and violet spikes',
        'royal blue ice dragon head with a brilliant crown of ice blades',
        'ornate bronze clockwork owl with outstretched wings holding a pendulum',
        'flying jack in the box pumpkin puppet in red harlequin armor',
        'armored angelic lion with four gold and white wings',
        'spiral turquoise nautilus shell monster with long indigo tentacles',
        'fiery vermilion two headed phoenix with golden tail feathers',
        'dark armored demon skull with curved horns and a crown of crimson blades']):
        name=('scout' if i<8 else 'warden')+str(1+i%8)
        image('sprite/'+name,5532904+313*i,'single isolated flying enemy, one creature, no humans, (pure white background:1.45), '+subject+', symmetrical, bold black outlines, graphic silhouette, saturated colors, cute fantasy arcade game mascot, front view'+white,(768,768),'key',320,'cropped, shadows, ground, horizon, scenery, landscape, multiple, words, humanoid',steps=20)
    spells=[
        ['red eye opening inside a violet ring','double spiral of purple feathers','piercing crimson light shooting out of a giant eye'],
        ['two mirrored turquoise daggers','twin silver ice swans','crystal mirror shattering in blue light'],
        ['golden hourglass with frozen sand','giant brass gears with electric sparks','swinging gold bell with concentric shockwaves'],
        ['crimson laughing theater mask','scissors cutting a web of red strings','dancing marionette in a cyclone of rose petals'],
        ['shower of burning gold meteors','shattered halo with white feathers','twin shooting stars of gold and violet'],
        ['twin curling turquoise ocean waves','pearlescent spiral shell with bubbles','star caught in a deep sea vortex'],
        ['crimson wings of fire','golden eclipse of the red moon','soaring phoenix of molten flames'],
        ['inverted black crown with a crimson jewel','dark planet breaking into glowing fragments','black hole with red orbital rings','violet and gold supernova in a field of stars']]
    icons=[('spell'+str(i+1)+str(j+1),s) for i,row in enumerate(spells) for j,s in enumerate(row)]
    icons.extend([('salvo','three brilliant blue energy bolts streaking upwards'),('lumen','massive white cyan laser from an arcane cannon'),('novaheart','burning pink star exploding in a golden ring')])
    extra=[
        'three luminous violet tears falling from a red eye',
        'an endless hallway of turquoise mirrors reflecting a silver star',
        'a golden clock with two luminous hands moving backwards',
        'an ornate red and gold marionette control cross with four threads',
        'a golden constellation of six stars connected by white lightning',
        'a blue green jellyfish with luminous trailing tentacles',
        'two crescent moons facing each other across a crimson sun',
        'a dark star tearing a violet rift in space']
    icons.extend(('veil'+str(i+1),s) for i,s in enumerate(extra))
    image('sprite/panel',651643,'one small blue crystal floating magic satellite with a golden crescent frame, centered, symmetrical, bright cyan core, sharply defined outline, isolated on pure white background'+white,(640,640),'key',160,'text, people, landscape, shadows, multiple',steps=18)
    for i,(name,subject) in enumerate(icons):
        image('skill/'+name,4195026+103*i,'fantasy video game ability icon, '+subject+', strong diagonal glowing energy trails, elegant dramatic square composition, large luminous central symbol, deep midnight blue background, sharp high contrast, beautiful digital painting',(640,640),limit=192,negative='people, text, borders, ui, panels, grid, sheet',anime=False,steps=18)

