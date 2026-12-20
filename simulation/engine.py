"""Small line-oriented controller. No browser, network or task details."""
from rat import Rat, np
import sys, json, hashlib
from pathlib import Path

model = Rat()
weights = hashlib.sha256(Path(__file__).with_name("policy.npz").read_bytes()).hexdigest()
for line in sys.stdin:
    req = json.loads(line)
    if 'target' in req:
        model.reset(req['target'])
    # Four consecutive 10 ms samples, retained even when rendering at 25 Hz.
    path = []
    for _ in range(req.get('ticks', 4)):
        model.step()
        path.append(model.head.round(7).tolist())
    velocity = np.linalg.norm(model.data.qvel[:2])
    print(json.dumps(dict(**model.pose(),speed=float(velocity),headPath=path,weights=weights),
                     separators=(',',':'),allow_nan=False),flush=True)
