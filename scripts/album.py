"""Select a gap-free performance of each new cue, then render menu music and SFX."""
from battle_music import TICKS,SCORE,compose,picks,selection
from score_export import export
import subprocess,json,sys
from forge import ROOT,jobs
chosen=picks()
for name in sys.argv[1:] or TICKS:
    if export(*selection(name)):
        continue
    for version in dict.fromkeys([selection(name)[1], *range(10)]):
        compose(name,version)
        if export(name,version):
            chosen[name]=version
            (SCORE/'takes.json').write_text(json.dumps(chosen,indent=2))
            break
    else:raise ValueError('No suitable take for '+name)
if not sys.argv[1:]:
    subprocess.run([sys.executable,'-B','-X','utf8','-u',str(ROOT/'scripts/forge.py'),
                    *(key for key,item in jobs.items() if item['type']!='image')],check=True)
print('Recorded',len(chosen),'cues')

