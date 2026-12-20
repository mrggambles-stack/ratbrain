# ratbrain

A virtual lab rat uses its head as a mouse. Give it a Solana token form and it has to walk, stand up and hold still six times to finish.

[Watch Ratbrain](https://ratbrain.mrggambles.workers.dev/) · [Measure the clicks](#check-it-yourself) · [Read the studies](simulation/NOTICE.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/experiment.png">
  <img alt="A simulated white rat walks forward and stands. Its head steers the pointer to the name field. After a one-second hold, Chrome accepts the click and the script types Ratbrain." src="docs/reach.gif" width="1000">
</picture>

*The first click, recorded in Chrome. The counter below the rat measures how long its head stays on target.*

The interesting part is the click it missed. On the first run the rat failed to select the artwork. We shuffled the form. This time it selected the artwork on its first try and missed the description instead. [The miss followed the fourth row](#the-fourth-row).

**These recordings are offline rehearsals.** The last click produces an unsigned Pump instruction. No coin was issued.

[Run it](#running-it) · [Inspect the recordings](#check-it-yourself) · [Full dashboard](docs/experiment.png) · [Research](#credits)

## How the rat operates Chrome

Open the dashboard and a second, isolated Chrome session loads a local token form. [A script](computer/chrome.mjs) measures the first field. [The controller](computer/control.mjs) turns a point inside it into a target about a metre ahead of the rat and 20 cm off the floor.

[SCAMPER](https://aidansirbu.com/SCAMPER-site/) learned how rats move from animal motion recordings. We use its trained `walk_rear` model. Every 10 milliseconds the network gets a target and feedback from the simulated body. It sends 38 motor commands to [MuJoCo](https://mujoco.org/). The physics engine advances five steps. We read the new skull position.

| What the rat does | What happens in Chrome |
| --- | --- |
| Walks forward | Pointer moves right, 350 pixels per metre |
| Moves sideways | Pointer moves vertically, 1,150 pixels per metre |
| Rears up | Head height enters the target band |
| Holds its head there for one second | Chrome receives a click at the measured position |
| Drifts outside the target | The hold counter returns to zero |

The cursor can sit over a button for seconds without a click. The skull must also stay within 14 mm of the target on the floor plane and within 27 mm of its height. All three checks must hold for **100 consecutive samples**. Chrome receives the pointer position every fourth sample.

After each successful text-field click, the script checks which field has focus and types the preset name, ticker or description. The last three clicks select the local artwork, review the draft and run the rehearsal. Each attempt starts from the same pose.

## The fourth row

In the [original run](docs/run.json) the rat held the artwork target for 0.86 seconds, slipped out and lost the entire count. It tried again within the same five-second window and managed 0.57 seconds. Chrome got no click.

For the retry, the software moved the cue 52 mm to the left inside the same control. The rat held for 101 consecutive samples and Chrome accepted the click at `(329, 253)`.

![The first attempt peaks at 86 consecutive samples and resets. The second reaches 101 after 2.68 seconds. The dashed line marks the 100-sample threshold.](docs/holds.svg)

Then we pressed **Shuffle**. The [second run](docs/shuffled.json) put a different field at every position. Here are the actual click coordinates in the 500 × 340 browser.

| Row | Original | Shuffled | Click (x, y) | Attempts |
| --- | --- | --- | ---: | ---: |
| 1 | Name | Ticker | 346, 95 | 1 |
| 2 | Ticker | Name | 348, 143 | 1 |
| 3 | Description | Artwork | 346, 194 | 1 |
| 4 | Artwork | Description | 329, 253 | 2 |

The fourth row produced the **same head path, sample for sample**, on both attempts across the two runs. That makes sense. The model gets coordinates. It never sees the word “Artwork”. The reset pose and controller are deterministic, so moving the label changes which field gets the difficult reach.

Both recordings contain 2,124 head positions over 21.24 simulated seconds, seven attempts and six clicks. Time spent typing or waiting for Chrome falls outside the simulation clock. Ten misses on any control stop the run.

## Reading the instruments

| On screen | What it measures |
| --- | --- |
| Rat view | The simulated skeleton drives a [3D model](public/rat/animal.js). The camera follows the body. |
| Computer | Frames from the offline Chrome session with the projected pointer overlaid |
| Speed | Horizontal speed of the simulated body, in metres per second |
| Head height | Height of the skull above the floor, in centimetres |
| On target | Uninterrupted time in the target, capped at one second |
| Motor activity | Magnitudes of the first 32 motor commands over eight simulated seconds |
| Run log | Goal changes, missed holds, browser clicks and scripted typing |

## Where the rehearsal ends

The final click builds a SOL-paired Pump `create_v2` instruction locally. The [offline module](solana/README.md) checks all 16 accounts and 117 instruction bytes against a fixed reference. The mint and wallet slots use inert placeholders. Even a successful rehearsal leaves the signature count at zero.

A transaction on Solana would have its own signature and mint address. The repeated digest in these recordings only identifies the rehearsal instruction.

The [operator desk](docs/HANDOFF.md) runs on a different local port. During an authorized run, a real wallet must approve a specific, simulated transaction before the last reach. The rat must then earn its sixth click to release that transaction. This path has been tested with an isolated test wallet and a simulated network. The rehearsal requires no wallet.

## Check it yourself

Use the two recordings in this repository, or go to **Proof → Export run** after a fresh rehearsal. Export before restarting or shuffling. The next run replaces the current one.

```sh
node tools/verify.mjs docs/run.json
node tools/verify.mjs docs/shuffled.json
node docs/compare.mjs
```

The [verifier](tools/verify.mjs) recomputes the targets, checks the model fingerprint, counts uninterrupted holds and compares the projected coordinates with the recorded Chrome events. The [comparison](docs/compare.mjs) checks every head position in row four. Run it with `--figure` to regenerate the chart.

```text
Fourth row in the two recordings: art and description
Attempt 1 | 5 seconds | 86 consecutive samples | no click
Attempt 2 | 2.68 seconds | 101 consecutive samples | click
```

After [installing the runtime](#running-it), rerun the physics from the recorded goals instead of trusting the stored positions.

```powershell
.venv\Scripts\python.exe tools/replay.py docs/run.json
.venv\Scripts\python.exe tools/replay.py docs/shuffled.json
```

On the recorded Windows setup each command reproduced all 2,124 skull positions within one micrometre per coordinate. Small numerical differences can accumulate on a different CPU or library version. A matching replay establishes consistency with the model. It cannot authenticate the person who recorded the run.

## What the rat controls

- **Movement and clicks.** The trained model steers the pointer through its body. Software supplies the goal, measures the hold and passes the click to Chrome. It never clicks on a timeout.
- **The experimenter chooses the task.** A script supplies the order, token details and artwork. The model has no visual input from the browser and cannot read or write copy.
- **The animal is simulated.** SCAMPER models movement. Ratbrain has no neuron-by-neuron map of a rat brain. The activity display shows motor commands.
- **The browser is isolated.** The experiment operates one local form in a fresh offline session. It has no access to personal tabs or desktop applications.

## Running it

On the configured Windows machine, double-click **Start Ratbrain.cmd**. Leave the launcher open and visit [the experiment](http://127.0.0.1:4737). **Restart** repeats the layout. **Shuffle** becomes available once a run finishes.

For a fresh checkout, install Google Chrome, Node.js 24 and Python 3.12. From the repository root on Windows, run

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r simulation/requirements.txt
npm ci
npm start
```

The weights, fonts and artwork are bundled. Installation needs internet access. The rehearsal runs offline on the CPU with WebGL 2 for the viewer. On macOS and Linux use `python3` and `.venv/bin/python` for the Python steps. Only Windows has been tested. Set `RAT_PYTHON` to select another Python executable.

For the control rules, instruction checks and complete browser journey, run

```sh
npm test
npm run test:browser
```

## Forking it

To give the rat another task, start with [the form](computer/form.html), [the controls](computer/control.mjs) and [the browser driver](computer/chrome.mjs). For a different reach, change the cue in `target()`. To change how long the rat must hold still, update [the experiment](computer/run.mjs), [the verifier](tools/verify.mjs) and their tests together. Keep the original recordings tied to the original rules.

## Hosting it

[The local server](server.mjs) listens on loopback. Every open dashboard tab shares one experiment. When the last tab closes, the server waits 15 seconds before releasing the browser and simulation. A static copy of the dashboard alone cannot run the physics engine or drive Chrome.

## Credits

[Flybrain](https://github.com/fruitflydev/flycoinrh) inspired the idea of giving a simulated animal a launchpad. Ratbrain uses a different control mechanism, based on [*A latent control model for realistic rodent motion*](https://arxiv.org/abs/2610.27279) by Aidan Sirbu, Charles Y. Zhang, Yuanjia Yang, Bence P. Ölveczky, Talmo D. Pereira and Blake A. Richards.

Ratbrain is an independent experiment. See the [research and asset credits](simulation/NOTICE.md) for the [SCAMPER code](https://github.com/asirbu77/SCAMPER), [trained checkpoint](https://huggingface.co/datasets/sirbu/SCAMPER), conversion steps, licenses and original authors.
