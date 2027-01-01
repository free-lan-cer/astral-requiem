"""Original game art and music briefs, independent seeds per render."""
import engine
jobs={}
def image(id,seed,prompt,size=(1024,1024),cut=None,limit=None,negative='',anime=True,steps=26):
    bad='text, signature, logo, watermark, letters, frame, border, multiple views, lowres, bad anatomy, deformed, worst quality, low quality, jpeg artifacts, blurry, bad hands, extra digits, extra limbs, nude, cleavage, simple drawing, grainy, sketch, monochrome, ' + negative
    jobs[id]=dict(type='image',seed=seed,prompt=prompt+', masterpiece, best quality, very aesthetic, absurdres',negative=bad,size=size,steps=steps,cut=cut,limit=limit,model=engine.ANIME_CHECKPOINT if anime else engine.CHECKPOINT)

hero=('1girl, solo, adult, original, beautiful silver hair, very long flowing hair, hair blowing in wind, wispy bangs, blue eyes, star hair ornament, black hair ribbon, elegant black and midnight blue gothic military dress with ornate gold embroidery, high collar, long sleeves, white frills, blue gemstone brooch, black gloves, ')
scene=('night, enormous luminous full moon, starry sky, shooting stars, sprawling gothic city skyline below, spires, clouds, deep indigo sky, blue and violet, floating sparkles, rose petals, dramatic moonlight, ethereal rim lighting, highly detailed fantasy anime illustration, vivid colors')
image('title/nocturne',829357,hero+'upper body, looking back over shoulder at viewer, facing left, serious, from side, wind, twisting body, diagonal composition, hair flowing to the right, glowing blue magical staff, '+scene,(1216,896),steps=32)
image('title/celeste',271399,hero+'upper body, three-quarter view, looking at viewer, determined, side profile, holding ornate magical staff with golden wings and glowing crystal, wind, dynamic angle, dutch angle, '+scene,(1152,960),steps=32)
image('stage/city',771338,'scenery, no humans, fantasy cityscape, aerial view, ruined gothic cathedral and victorian city at night, river of stars, brilliant windows like stars, mist, deep blue moonlight, broken spires, mountains, '+scene,(896,1216),negative='girl, people, character')
white=', full body, centered, floating, white background, simple background, isolated on white, clear silhouette, detailed anime game sprite, vibrant colors, clean ink outlines, cel shading'
image('sprite/luna',271399,hero+'chibi, from behind, back view, facing away, flying, outstretched arms, short cape, boots, two small mechanical white wings, blue magic wand'+white,(832,1024),'key',384,'shadow, scenery, cropped, ground, looking back')
image('sprite/iris',176216,'1girl, solo, original, adult, gothic witch, mysterious, full length flowing black dress, purple hair floating, eyes covered by black veil, holding a large glowing red eyeball, gigantic ornate black mechanical halo covered with red eyes, many eyes, multiple black feathered wings, gold chains, thorns, gothic horror, symmetry, red and black'+white,(1088,960),'key',720,'scenery, cropped, ground, shadows')
image('sprite/wisp',19082,'one small cute evil flying eyeball monster, single large glowing pink iris, black bat wings spread, small gold horns, symmetrical, front view, fantasy RPG enemy'+white,(896,896),'key',224,'humanoid, girl, people, ground, shadow')
image('sprite/sentinel',13927,'one armored purple flying skull monster, golden horns, sharp metal mask, glowing orange eyes, pair of spread purple crystal wings, ornate, symmetrical, front view, fantasy RPG enemy'+white,(896,896),'key',288,'humanoid, girl, people, ground, shadow')
for i,(key,desc) in enumerate([
 ('volley','three blue glowing crystal magic missiles flying upwards with blue light trails'),
 ('cannon','powerful cyan laser beam shooting diagonally upwards through golden magic circle'),
 ('requiem','brilliant pink starburst inside an ornate radiant golden eight pointed star surrounded by violet rings')]):
    image('skill/'+key,38216+i,'game skill icon, close up, '+desc+', dark navy background, swirling energy, vibrant, dramatic contrast, high fantasy spell, beautiful magical VFX, digital painting',(832,832),limit=192,negative='person, human, girl, boy, collage, grid',anime=False,steps=24)
image('vfx/seal',145914,'intricate thin white lines of concentric geometric magic spell circle, sacred geometry, astrological chart, glowing white line art, centered, isolated on pure black background, symmetrical, flat vector, full circle',(896,896),'light',768,'girl, person, scenery, cropped, perspective, color',False)

for name,seed in [('sidera',8191574),('lyra',2931576)]:
    image('title/'+name,seed,'1girl, solo, original, adult, (silvery white hair:1.25), very long flowing hair blowing to the right, bangs, blue eyes, golden star hair ornament, black hair bow, elegant ornate black and dark blue gothic military dress, gold embroidery, high collar, white frills, sapphire brooch, long sleeves, upper body, looking over shoulder at viewer, serious, from side, facing left, beautiful face, dynamic angle, holding a gold staff with a glowing blue crystal, night, huge luminous full moon behind head, sparkling starry night sky, night city lights, fantasy gothic city, towers in distance, dark blue sky, glowing blue butterflies, purple nebula, rim lighting, backlighting, detailed background, detailed anime fantasy illustration, dramatic lighting',(1216,896),steps=32)
image('sprite/seren',45826,'1girl, solo, adult, original, chibi, (silver hair:1.3), straight long hair, (from behind:1.4), back to viewer, flying, facing away, black bow, dark navy blue and white frilly magical dress, long sleeves, black boots, gold star ornaments, black cape, small white wings, holding magic wand, symmetrical'+white,(896,1024),'key',384,'shadow, scenery, cropped, ground, looking back, eyes, face')
image('sprite/mote',87267,'one round dark purple slime monster, one big glowing pink eye, two bat wings, gold horns, symmetry, front view, fantasy RPG enemy, cute, single object'+white,(896,896),'key',224,'humanoid, girl, people, ground, shadow, multiple, sheet')
image('title/seraph',276449,'1girl, solo, adult, original, (very long silver hair:1.25), hair fluttering, blue eyes, black bow with gold star hair ornament, ornate navy blue gothic dress, gold embroidery, white lace, high collar, long sleeves, white pleated skirt, black boots, blue brooch, holding a long golden staff with a glowing sapphire crystal, action pose, flying'+white,(832,1216),'key',1024,'shadow, scenery, cropped, ground')

for i,(name,scene) in enumerate([
    ('glass','the inside of a majestic infinite mirror cathedral of blue glass, reflections, mirrored crystal columns, pale turquoise light, rose windows, endless abyss, symmetry'),
    ('clock','inside the vast gothic clock tower, massive glowing ornate antique astronomical clock face, intricate golden gears in the air, copper and amber, dark shadows, sunset'),
    ('stage','an eerie empty opera house, red velvet curtains pulled back, center stage, broken marionette strings, hundreds of lit candles, baroque, wine red and black, chandelier'),
    ('heaven','floating ruins, broken white marble temples in the clouds, celestial stairs ascending into a sunset sky, meteor shower, shooting stars, lavender and rose gold'),
    ('storm','upside down destroyed gothic city hanging from the sky, spires pointing down, black hole, swirling red storm clouds, dark eclipse with glowing red corona, lightning, apocalypse')]):
    image('stage/'+name,667589+i,'scenery, no humans, '+scene+', atmospheric, intricate environment, highly detailed anime fantasy illustration, epic vista, magical glowing lights, sparkling particles, cinematic lighting',(896,1216),negative='girl, people, character')

for i,(name,subject) in enumerate([
    ('mirror','ice queen, blue skin, crystal veil, white gown, long flowing cyan hair, diamond crown, surrounded by sharp floating mirror shards, huge butterfly wings of blue stained glass'),
    ('hora','clockwork queen, mechanical bronze wings with gears, massive golden clock halo, glowing yellow eyes, long red hair, elaborate black and amber ball gown, crown, holding scythe'),
    ('doll','eerie porcelain doll, marionette, red velvet gothic lolita ball gown, long black twin tails, black ribbons, white mask, frills, four articulated spider arms, puppet strings, roses'),
    ('vesper','fallen angel, dark skin, white hair, gold blindfold, star crown, tattered flowing black dress with gold ornaments, six huge purple and golden feathered wings spread, chains, fire'),
    ('void','gigantic black mechanical god, black sun, glowing red eye in center of black sphere, colossal inverted golden crown, shattered clockwork halos, dark cathedral spires pointing downwards, mechanical wings, black and crimson, gothic horror')]):
    theme='1girl, solo, adult, original, mysterious gothic witch, ' if i<4 else 'no humans, one monster, '
    image('sprite/'+name,524926+i,theme+subject+', front view, symmetrical, dark fantasy boss'+white,(1088,960),'key',720,'scenery, cropped, shadow, ground, city, multiple views')
for i,(name,subject) in enumerate([
    ('facet','glowing cyan fairy with massive crystal butterfly wings'),
    ('gear','clockwork owl monster, round, golden, mechanical gears and wings'),
    ('string','dark gothic doll with bat wings, red dress, creepy white mask'),
    ('comet','fantasy purple fiery bird, bright golden eyes, feathers of fire'),
    ('night','black mechanical dragon head with wings, red glowing eyes, sharp metal spikes')]):
    image('sprite/'+name,436782+i,'one small cute '+subject+', symmetrical, front view, fantasy RPG flying enemy'+white,(896,896),'key',256,'shadow, background details, ground, multiple, sheet')

image('vfx/sigil',621655,'bright electric blue glowing magic circle with a five pointed star in the center, concentric rings of runes, luminous intricate arcane sigil on completely black background, blue neon, front view, game effect, high contrast, symmetrical, thin lines, floating, isolated',(896,896),'light',768,'white background, people, landscape, cropped, objects, frame',False,28)
import journey
journey.register(image,white)
import spells
spells.register(image,white)
tracks=[
 ('title',156,'F# minor','Rousing dramatic symphonic rock overture, expressive grand piano and soaring solo violin over a powerful string orchestra, energetic drums, chimes and heroic brass, passionate main theme'),
 ('road1',172,'A minor','Racing piano runs over a sparkling synth bass and rock drums. Bright violin harmonies and heroic trumpet take the theme over a nocturnal city. Exciting soaring flight'),
 ('witch1',180,'D minor','Baroque harpsichord against high staccato strings, vicious symphonic metal drums, a haunting dancing violin hook over low organ chords, dangerous and agile'),
 ('road2',174,'E minor','Glassy celesta and crystal bells, soaring flute melody, intricate synth arpeggios, liquid drum and bass, underwater mirror palace, magical and elegant'),
 ('witch2',182,'B minor','Icy neoclassical trance, twin dueling synth leads alternating rapidly over electric violin ostinato, punchy four on the floor kick and dark pulsing sub bass'),
 ('road3',176,'G minor','Brisk mechanical clockwork theme with ticking rim clicks, plucked strings and syncopated piano, expressive clarinet and a driving breakbeat, steampunk orchestra'),
 ('witch3',184,'C# minor','Progressive symphonic rock with an intricate electric guitar riff, cathedral organ, tight syncopated drums, epic strings and bell strikes, duel against time'),
 ('road4',178,'C minor','Twisted carnival dance with staccato accordion, harpsichord and pizzicato strings, rattling snare rolls, ominous theater, fast dynamic changes'),
 ('witch4',186,'F minor','Dramatic theatrical gothic metal, virtuoso solo violin, haunting music box interlude, relentless double kick and orchestral stabs, manic marionette ballet'),
 ('road5',180,'D major','Celestial uplifting melodic trance with bright layered piano chords, pump bass, glittering harp runs and an emotional high violin crescendo, soaring through clouds'),
 ('witch5',188,'F# minor','Melodic power metal with angelic sweeping orchestral backing, piercing trumpet theme, double bass drums, blazing electric guitar solo and crashing cymbals, falling stars'),
 ('road6',182,'C minor','Oceanic progressive drum and bass, sweeping string section and bright electric piano cascading like surf, liquid bass, sharp syncopated snare'),
 ('witch6',190,'G minor','Tempestuous virtuoso cello and electric guitar in dramatic dialogue, rushing arpeggios and breakneck melodic metal drums, tidal waves of brass'),
 ('road7',186,'E minor','Fast Japanese festival rock, racing plucked strings answered by bright trumpets, thundering taiko drums and electric bass in a sea of flames'),
 ('witch7',194,'B minor','Fiery symphonic speed metal, scorching lead guitar, grand piano runs and a heart rending violin anthem, double kick thunder and a blazing brass climax'),
 ('road8',190,'G# minor','Apocalyptic electronic orchestral march, dark brass, rolling taiko rhythms, furious bass synth, arcing emotional piano melody, gathering storm'),
 ('witch8',198,'D minor','Apocalyptic gothic symphonic metal finale, towering pipe organ theme, ominous orchestral swells, rapid piano runs, escalating percussion, heroic solo trumpet counter melody, explosive climax'),
 ('ending',144,'A major','Triumphant bittersweet symphonic rock ending, sweeping strings and ringing electric guitar over grand piano runs, live rock drums and an emotional victorious key change at sunrise')]
for i,(key,bpm,scale,brief) in enumerate(tracks):
    if key not in ('title','ending'):continue  # Combat cues use battle_music.py.
    prompt='Original instrumental Japanese fantasy video game soundtrack. '+brief+'. Clean studio sound, expressive melodic development, seamless loop, instrumental only, no vocals.'
    jobs['bgm/'+key]=dict(type='bgm',spec=dict(kind='music',prompt=prompt,ai=False,seed=570415+i*659,music_model='ace_step_15',music_seconds=round(240*44/bpm,2),music_planner=False,bpm=bpm,keyscale=scale,meter='4',loop_mode='on',music_master=True,sound='ogg'))

for i,(key,kind,duration,brief) in enumerate([
    ('shots','attack',.25,'a single gentle soft short high sci fi laser zap pew, crisp quick attack'),
    ('charge','magic',.7,'An ascending luminous crystalline electric energy cannon power up charge building energy'),
    ('fire','explosion',.72,'powerful magic beam firing whoosh with bass impact and sparkling crystalline burst'),
    ('stream','magic',1.23,'continuous plasma beam deep electric bright shimmering hum, steady resonating force field'),
    ('fade','magic',.52,'soft airy whoosh of dissipating magical energy with a short sparkling tail'),
    ('graze','magic',.3,'extremely short very soft high glass ping, delicate sparkle, single small chime'),
    ('hurt','explosion',.64,'sharp cracking breaking glass shield with a heavy impact'),
    ('burst','explosion',.48,'short muffled punchy fantasy game enemy explosion pop'),
    ('shift','magic',1.52,'large crystal glass shattering with resonant bell and rushing air'),
    ('cursor','magic',.21,'very short clean high blip, soft user interface cursor tick'),
    ('decide','magic',.55,'sweet clear confirmation sparkle chime, rising, magical selection menu'),
    ('nova','explosion',1.85,'colossal explosion of arcane energy followed by warbling waves of plasma'),
    ('alert','magic',1.24,'ominous bell rings with descending pitched resonant tail, warning signal')]):
    jobs['sfx/'+key]=dict(type='sfx',spec=dict(kind=kind,prompt=brief+', isolated video game sound effect, no music',ai=False,duration=duration,sound='ogg',seed=673412+311*i))

image('vfx/orbit',621655,jobs['vfx/sigil']['prompt'].split(', masterpiece')[0],(896,896),'key',768,'white background, people, landscape, cropped, objects, frame',False,28)
for i,(name,subject) in enumerate([
    ('prism','single luminous floating faceted diamond crystal orb with sharp cyan and violet facets and gold corners'),
    ('petal','one single luminous pink lotus blossom with gold accents, seen from directly above, isolated'),
    ('flare','single brilliant golden eight-pointed celestial star, sharp symmetrical points, burning orange core'),
    ('wing','one single iridescent blue white feather with a gold spine, angled upward, swirling cyan light, delicate cutout'),
    ('moon','a single thin silver crescent moon, sharp curved tips, violet nebula inside, gold filigree')]):
    image('vfx/'+name,685111+i*151,'one magic projectile, fantasy arcade game sprite, '+subject+
          ', visually distinct silhouette, (pure white background:1.55), isolated object on white, centered, saturated colors, dark outline',
          (640,640),'key',256,'shadows, ground, fog, multiple objects, gradient background, characters, cropped',False,20)
for i,subject in enumerate([
    'a single watchful scarlet eye, vivid purple iris, narrow black pupil, two gold eyelids with spikes',
    'ornate ice blue diamond shaped silver mirror with a cyan crystal center and small spiky icicles',
    'a single symmetrical brass clock gear with twelve teeth and a glowing orange center viewed from above',
    'a single crimson and gold four pointed marionette cross, small red silk ribbons, shiny ruby jewel in its center',
    'a single faceted golden five pointed star with bright blue diamond core, two small white wings',
    'one luminous turquoise jellyfish, rounded bell, blue translucent rippling tentacles',
    'a single burning red sun with an intense gold corona and a dark red center, round silhouette',
    'an isolated black hole, a dark central sphere surrounded by a swirling galaxy of violet and crimson stars']):
    image('vfx/seal'+str(i+1),710152+i*383,'single magical emblem, '+subject+
          ', centered isolated game sprite, clean black outline, high contrast, (pure white background:1.55), no shadows',
          (640,640),'key',192,'people, hands, landscape, shadows, text, multiple objects, border, ground, cropped',False,20)
for i,(name,kind,duration,brief) in enumerate([
    ('chime','magic',.58,'a single clear glass bell chime with a rising high shimmering crystal overtone, light and short'),
    ('arc','attack',.74,'a single bright electronic zap with fast sweeping pitch, sparkling laser whoosh and a short tail'),
    ('bloom','magic',1.06,'a single magical burst of radiant light, soft explosive wind with shimmering cascading crystal sparks')]):
    jobs['sfx/'+name]=dict(type='sfx',spec=dict(kind=kind,prompt=brief+', isolated video game sound effect, no music',
        ai=False,duration=duration,sound='ogg',seed=501462+257*i))
image('stage/ruin',871752,'no humans, scenery, from above, ruined city, abandoned gothic cityscape at night, broken towers, shattered gothic cathedral, empty street, glowing blue magic and fireflies, distant lights, dark silhouettes, moon in the night sky, purple clouds, blue fog, magical realism, deep indigo, highly detailed beautiful fantasy anime illustration',(896,1216),negative='girl, people, figure')
image('title/dawn',387625,hero+'from behind, back view, standing on rooftop, facing away, distant view, wind, glowing golden sky at sunrise, clouds, butterflies, vast gothic city and cathedral spires below, sun rays, warm lighting, scenic fantasy vista, atmospheric anime illustration',(1344,768),steps=30)
image('sprite/eclipsecore',73153,'no humans, single colossal (inverted golden spiked crown:1.3) around a black hole with a red corona, round, many downward spikes, gothic cathedral spires, black mechanical clockwork sphere, glowing crimson center, shattered halo, occult, ornate antique gold, symmetry, JRPG final boss, dark fantasy digital painting'+white,(1088,960),'key',720,'wings, head, person, human, woman, girl, landscape, shadow, base, floor',False,32)
image('sprite/frost',42773,'1girl, solo, adult, original, blue ice witch, long flowing light cyan hair, spiked silver crown, dark blue gown, butterfly wings made of blue mirrored stained glass, crystals, symmetrical, front view, fantasy RPG boss'+white,(1088,960),'key',680,'shadows, landscape, scenery, cropped')
image('sprite/dial',466391,'1girl, solo, adult, original, clockwork queen, golden mechanical wings shaped like gears, roman clock halo, red hair, black gown with gold accents, crown, wielding an ornate staff, symmetrical, front view, fantasy RPG boss'+white,(1088,960),'key',680,'shadows, landscape, scenery, cropped')
image('sprite/phoenix',360734,'one cute purple phoenix bird, wings spread, flying, bright golden eyes, flaming feather crest, gold and purple, front view, symmetrical, fantasy game enemy'+white,(896,896),'key',256,'shadow, ground, multiple, character sheet')


for i in range(2):
    image('title/guardian'+str(i),735726+i,'1girl, solo, original, adult, (full body:1.4), (wide shot:1.2), long silver hair flowing in the wind, bangs, blue eyes, golden star hairclip, navy hair bow, elegant long midnight blue and gold gothic military coat dress, high collar, long sleeves, gold trim, white frills, black tights, high boots, wielding a long ornate golden wand with glowing blue crystal, flying, looking at viewer, dynamic pose'+white,(896,1216),'key',1120,'cropped, out of frame, shadow, scenery, close up, portrait, upper body',True,30)
