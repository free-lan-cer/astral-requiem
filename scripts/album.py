"""Generate and master all 18 local ACE performances."""
import sys
from battle_music import compose, selection
from score_export import ALL, export

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        take=selection(name)
        compose(*take)
        if not export(*take):
            raise ValueError('Check the mastered cue '+name)
