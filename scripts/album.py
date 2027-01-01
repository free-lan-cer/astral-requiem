"""Generate the selected local instrument banks and master all 18 cues."""
import sys
from battle_music import compose, selection
from score_export import ALL, INSTRUMENTS, export

if __name__ == '__main__':
    for source in INSTRUMENTS:
        compose(*selection(source))
    for name in sys.argv[1:] or ALL:
        take=selection(name)
        compose(*take)
        if not export(*take):
            raise ValueError('Check the mastered cue '+name)
