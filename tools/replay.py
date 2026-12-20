"""Check an exported trace against local physics and model inference.

Small numerical differences between CPUs or libraries may compound across steps.
A mismatch is a reason to inspect the environment and log, not proof of fraud.
"""
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'simulation'))
from rat import Rat, np

def replay(path):
    r = Rat()
    log = json.loads(Path(path).read_text(encoding='utf-8'))
    count=0
    trials = [log['reach']] if log.get('mode')=='explore' else log['trials']
    for i,trial in enumerate(trials):
        r.reset(trial['goal'])
        for n,head in enumerate(trial['heads']):
            r.step()
            if not np.allclose(r.head,head,rtol=0,atol=1.e-6):
                raise ValueError(f'Trace diverges in trial {i+1} at sample {n+1}')
            count+=1
    print(f'Reproduced {count} skull positions from {len(trials)} trials')

if __name__=='__main__':
    if len(sys.argv)!=2:
        raise SystemExit('Pass one exported JSON path')
    replay(sys.argv[1])
