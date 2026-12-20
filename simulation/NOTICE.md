# Research and asset credits

Ratbrain uses the published SCAMPER controller to study movement. The computer task, head-to-pointer calibration, dashboard, 3D appearance and offline Solana exercise are independent additions. The original researchers have no affiliation with this project.

## SCAMPER

Aidan Sirbu, Charles Y. Zhang, Yuanjia Yang, Bence P. Ölveczky, Talmo D. Pereira and Blake A. Richards. [A latent control model for realistic rodent motion](https://arxiv.org/abs/2610.27279). See the [research site](https://aidansirbu.com/SCAMPER-site/) for the original demonstrations.

- [Upstream code at commit 17e15db](https://github.com/asirbu77/SCAMPER/tree/17e15db5bfa677e0ff3cef6a130dbefa7be98b0d) is distributed under the [Apache License 2.0](LICENSE-SCAMPER). The files `arena.xml` and `rodent_no_tail_collisions.xml` come from `scamper/environment/rodent/xmls/` and are included unchanged. The separate empirical locomotion dataset is not bundled.
- [Upstream checkpoint dataset at revision ff44093](https://huggingface.co/datasets/sirbu/SCAMPER/tree/ff440931c862122554ffb3908eb8fa4fd4f8dc0e/checkpoints/walk_rear/scamper) is published under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled `policy.npz` is a conversion of the SCAMPER `walk_rear` TaskTransfer_38 checkpoint. We extracted the inference parameters and normalizers into NumPy arrays, omitting training state. We did not retrain the model.
- The [extraction tool](../tools/extract.py) expects the checkpoint directory containing both `brax_params` and `frozen_networks`. With NumPy and TensorStore 0.1.87 in a separate environment, run `python tools/extract.py PATH_TO_CHECKPOINT converted.npz`. TensorStore is unnecessary during inference.
- The bundled file has SHA-256 digest `c1ac4dc7f7a4792a56e2efcf19075dac147c44f541e16d13f19fbd521d8ce364`.

[rat.py](rat.py) adapts the observation conventions and inference path to NumPy and native MuJoCo. It scales the skeleton at load time, sets the actuator and solver parameters and runs deterministic policy inference. [engine.py](engine.py) returns poses and control data to the local experiment. The experiment uses its own goal coordinates, dwell test and retry rules. Its results are specific to this setup.

## Fonts and software

The dashboard includes local subsets of [IBM Plex Mono](../public/fonts/plex-LICENSE.txt) and [Schibsted Grotesk](../public/fonts/schibsted-LICENSE.txt). The font licenses accompany those files. Runtime dependencies are pinned in the [JavaScript lockfile](../package-lock.json) and [Python requirements](requirements.txt). The optional Pump SDK comparison has a separate [test setup](../solana/README.md).
