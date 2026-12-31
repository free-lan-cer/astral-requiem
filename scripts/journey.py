"""Additional local-llm-asset illustrations for the eight-stage campaign."""
def register(image,white):
    plain='shadow, ground, scenery, people, background details, cropped, multiple subjects, sprite sheet'
    for i,(name,desc) in enumerate([
        ('abyss','sea witch, extremely long dark teal hair, bioluminescent jellyfish crown, black and teal rippling victorian ball gown, golden trident, floating blue ribbons, dark ocean magic'),
        ('sol','(isolated on plain pure white:1.4), lunar witch, golden crown, orange eyes, scarlet hair flowing upwards, priestess in ornate black and red armored gown, red feather wings, golden sword, (white background:1.4)')]):
        image('sprite/'+name,926135+i,'1girl, solo, adult woman, original, elegant powerful dark fantasy queen, symmetrical, front view, '+desc+white,(1088,960),'key',720,'ground, shadow, scenery, cropped, background details, transparent',steps=29)
    for i,(name,desc) in enumerate([
        ('jelly','luminous turquoise jellyfish spirit with long violet tendrils and a single bright yellow eye'),
        ('ember','small bright red fire fox spirit, three burning tails and golden eyes'),
        ('sphinx','winged ice lion monster with huge blue crystal wings spread wide, roaring, cobalt ice armor'),
        ('scarab','heavy clockwork beetle, golden bronze shell with gears, massive gold armored horns and sharp blades'),
        ('mask','sinister harlequin mask, sharp grin, purple and red jester hat, black metal claws, winding ribbons'),
        ('gryphon','majestic golden griffin, armored eagle with luminous violet wings and a gold crown'),
        ('kraken','huge deep sea monster, purple octopus with a skull mask, glowing turquoise hooks and curling tentacles'),
        ('fenrir','(isolated on pure white:1.4), red armored winged wolf, ornate black horns, scarlet wings, golden eyes, black ink outlines'),
        ('reaper','mechanical demon, huge black metallic horned helmet, skeletal wings, glowing red core, deep crimson accents')]):
        image('sprite/'+name,751142+i,'no humans, solo, one floating '+desc+', front view, symmetrical, strong graphic silhouette, JRPG monster'+white,(832,832),'key',352,plain,steps=23)
    scenery=[
        ('trench','floating city under the sea, ancient ruins, enormous corals, schools of glowing fish, cerulean light shafts'),
        ('lunar','scarlet maple forest, path over a volcano to an ancient shrine on the moon, enormous blood moon, black and gold clouds'),
    ]
    for i,(middle,end) in enumerate([
        ('flying through a ruined gothic city, dark blue spires and glowing blue canals','massive cathedral roof among violet clouds, gigantic violet eye in a starry sky, black feathers'),
        ('hall of ice mirrors forming an infinite maze with cyan reflections, floating crystals','palace of mirrors, towering turquoise crystalline throne, aurora over a frozen lake'),
        ('flying inside the intricate bronze gear machinery of a giant clock tower, blue lightning','colossal glowing golden zodiac clock face floating above clouds, roman numerals and pendulum'),
        ('haunted puppet theater rafters, hundreds of glowing red strings and velvet curtains','opera house grand stage, blood red curtains and enchanted chandeliers over a checkerboard floor'),
        ('climbing up the shining golden pillars of a ruined sanctuary among pink clouds','sanctuary of the falling stars, shattered golden rings and raining comets, violet heavens'),
        ('flying down a turquoise underwater abyss, broken sea statues, glowing jellyfish','underwater cathedral in the abyss, black pearl in swirling cobalt ocean whirlpool, flowing bioluminescence'),
        ('ascending a mountain of vermilion temple gates, burning leaves, red moon','obsidian shrine atop a volcano, ring of blazing golden fire around an eclipsed red sun'),
        ('torn black cathedral spires upside down in a scarlet storm, forks of lightning','end of the universe, gigantic pitch black sun with crimson corona, distant fractured golden celestial clock rings and cosmic dust')],1):
        scenery.extend([('route'+str(i),middle),('arena'+str(i),end)])
    for i,(name,desc) in enumerate(scenery):
        image('stage/'+name,396174+i,'scenery, no humans, fantasy aerial environment, '+desc+', atmospheric perspective, dramatic scale, sweeping depth, gothic fantasy anime landscape painting, detailed, vibrant cinematic light, rich dark shadows',(832,1152),negative='human, character, person, girl, words, lens',steps=23)

