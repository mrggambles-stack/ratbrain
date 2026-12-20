"""Extract only the inference tensors from the original unmodified SCAMPER checkpoint."""
from pathlib import Path
import ast, json, sys
import tensorstore as ts
import numpy as np

root = Path(sys.argv[1]).resolve()
dest = Path(sys.argv[2])
tensors = {}
for label in ('brax_params', 'frozen_networks'):
    base = root / label
    config=json.loads((base / '_METADATA').read_text())
    for key in config['tree_metadata']:
        name = '.'.join(ast.literal_eval(key))
        if not name.startswith(('1.params.', '0.mean','0.std','decoder_params.', 'prior_params.',
                                 'imitation_normalizer.proprioception.')):
            continue
        if any(s in name for s in ('count','variance','eps','logvar')):
            continue
        t=ts.open({'driver':'zarr','kvstore':{'driver':'ocdbt','base':{'driver':'file','path':base.as_posix()+'/'},'path':name}},open=True).result()
        w=t.read().result()
        assert np.isfinite(w).all()
        tensors[name]=w
        if w.ndim>1 or name.endswith('mean'):
            print(name,w.shape)
dest.parent.mkdir(exist_ok=True,parents=True)
np.savez_compressed(dest,**tensors)
