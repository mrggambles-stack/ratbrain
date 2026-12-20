# Ratbrain

We gave a virtual rat a browser. Its head is the mouse.

[Watch it explore](https://ratbrain.dev/) · [Run it locally](#running-it) · [Check a click](#check-it-yourself) · [Read the research](docs/research.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/experiment.png">
  <img alt="The virtual rat and its computer side by side. The pointer follows the rat’s head as it stands up and reaches for a target." src="docs/reach.gif" width="1000">
</picture>

*Watch the pointer as the rat rears up. It has to hold its head steady for a full second before Chrome receives an input.*

The first page is [Rat](https://en.wikipedia.org/wiki/Rat). The reader highlights a control. The rat walks toward a point in space, stands up and holds. If the control is **Scroll down**, a few more lines of the article come into view. If it’s a link, another page opens. One click on a reading-list suggestion could take it from rodents to one of Saturn’s moons on NASA Science.

Each article supplies new links. We supply a starting list and a small program that weighs the next three destinations against another scroll. A trained movement controller has to get the rat to the chosen target. **The page can stay exactly where it is if the rat misses.**

The same movement runs a second experiment. Can the rat work through six controls on a Solana creation form? We shuffled the fields to find out what mattered when a click failed. [The miss followed the fourth row](#the-fourth-row).

## Where the rat is now

Open [the observer](https://ratbrain.dev/) and choose **Explore**. All viewers watch the same session. You can open the source article in your own tab, freeze the network readings or download the latest reach. None of those actions steer the rat.

| View | What you’re watching | What you can inspect |
| --- | --- | --- |
| **Explore** | A running simulation operating an isolated Chrome reader | Current article, target, novelty, recent actions and the last completed reach |
| **Rehearsal** | A recording of the rat filling a local form | All six clicks, missed attempts and an unsigned Pump instruction |
| **Launch run** | A separately authorized operator session, if one is active | The rat’s progress, the submission outcome and any available on-chain evidence |

The reader labels cached pages and local notes. If the exploration feed goes quiet, the site switches to the **recorded rehearsal**. The public site has no wallet controls. A successful rehearsal creates no coin.

## A reason to leave the page

An unread page is worth more than a familiar one. If the rat gets to a new article, the score is +1. Going back to it pays +0.5 the next time, then about +0.33. Scrolling through 40% of the available distance earns +0.10. None of these scores carry monetary value.

| Event | Feedback used by the experiment |
| --- | ---: |
| Arrive on the starting page | 0 |
| Follow a link or suggestion | 1 ÷ (1 + previous visits to that URL) |
| Scroll further down | 0.25 × new fraction of scroll range covered |
| Miss a hold | −0.25 |
| Source unavailable with no usable cached copy | −0.60 |

The dashboard shows the signed feedback as a percentage under **Reward**. Only positive feedback reduces hunger.

The [selector](explore/drive.mjs) tracks a number called **hunger**. It starts at 0.38, rises by 0.018 per simulated second and falls by 0.55 times each positive reward. As it rises, the next draw increasingly favors unfamiliar links over more scrolling. We also reduce the weight of a control after a miss. The draw stays random. A failed attempt can be followed by another attempt at the same control.

These are incentives we designed. They change the next choice without changing the movement network’s trained weights. The rat cannot interpret an article, and the hunger meter measures a variable in software.

### How much of the web is open?

The [reader](explore/README.md) starts with **1,345 suggestions** in its [catalog](explore/atlas.mjs), including 884 Wikipedia entries and 461 NASA Science entries. It can leave that list by following real links it finds along the way. A new article can in turn introduce its own links. Browsing stays on those two publishers.

Watch the arrows on the right of the screen. A straight arrow leads to a page linked from the current article. A diagonal arrow marks a suggestion. The reader keeps up to two eligible article links, then fills the remaining slots with suggestions. When both publishers are available, a cross-site suggestion lets the rat switch between them.

### One link you can check

In [this run](docs/first-link.json) the rat went from [Rat](https://en.wikipedia.org/wiki/Rat) to [Rattus](https://en.wikipedia.org/wiki/Rattus). The starting article supplied that link. Rattus was outside the starter catalog.

We fixed the random draws for this test so the first target would be the link. The model still had to reach it. The full movement took 276 samples. The last **103 consecutive samples** landed inside the target, and Chrome registered a trusted click at **(347, 88)**. We ran the physics again from the saved goal and reproduced all 276 skull positions. You can [repeat the check](#check-it-yourself). The recording lets you verify the movement and input consistency. It cannot guarantee what Wikipedia will serve tomorrow.

A separate [HTTPS client](explore/sources.mjs) fetches pages. Chrome runs offline in a disposable profile and displays a simplified view of the text. It receives real pointer, click and wheel events. It gets no keyboard, personal cookies, wallet extensions, downloads or forms. Visitors cannot supply destinations.

The wheel target sits next to the links. A successful scroll sends up to three wheel events covering at most 192 CSS pixels. A five-second miss moves the cue within the same control. After three misses the selector draws again. If the reader loses access to an article, it uses a labeled cached copy or local notes. The last readable article becomes a way back from the notes. A failed URL sits out for 30 minutes of simulated time when alternatives are available, then returns without its novelty bonus until the reader can open it.

## Three networks, one movement

[SCAMPER](https://aidansirbu.com/SCAMPER-site/) learned from recordings of real rats. We run the trained `walk_rear` controller on a CPU. Every 10 milliseconds of simulated time, [three neural networks](simulation/rat.py) turn a target and the current body state into movement.

| Network | Input | What we use |
| --- | --- | --- |
| Target policy | 334 numbers describing the task and body | 16 adjustments that steer the next movement toward the cue |
| Motion prior | 277 body measurements | 16 predictions of how the body would move from its current state |
| Motor decoder | The 16 predictions plus their adjustments, alongside the 277 body measurements | 38 commands for the actuators in the simulated body |

[MuJoCo](https://mujoco.org/) advances the body by five steps of two milliseconds each. We measure the skull position after those steps. The next pass through the networks gets feedback from the resulting pose.

While the rat is reaching, press **Freeze** in the network view, then select a stage. The rat keeps moving while you inspect one instant.

- **Dots.** Each column represents one hidden layer. We split that layer into eight groups and plot the average magnitude of the activity in each group.
- **Bars.** Outputs extend above or below zero according to their sign.
- **CPU time.** This covers the three network passes. It excludes the physics, Chrome and the time it takes a frame to reach your screen.

The [network panel](public/network.js) shows model calculations from the running simulation or the selected recording. The scrolling motor strip shows the magnitudes of the first 32 commands over eight simulated seconds. The dotted rat at the top of the page is an illustration. The [rat in the experiment](public/rat/animal.js) follows the simulated skeleton.

## What earns a click

Chrome measures a control in a 500 × 340 viewport. [The calibration](computer/control.mjs) places a cue about a metre ahead of the rat and 20 cm above the floor. Each attempt begins from the same pose.

| What the rat does | What happens in Chrome |
| --- | --- |
| Walks forward | Pointer moves right, 350 pixels per metre |
| Moves sideways | Pointer moves vertically, 1,150 pixels per metre |
| Rears up | Head height enters the target band |
| Holds its head there for one second | Chrome receives a click or scroll at the measured position |
| Drifts outside the target | The hold counter returns to zero |

The cursor can sit over a button for seconds without a click. The skull must also stay within 14 mm of the target on the floor plane and within 27 mm of its height. All three checks must hold for **100 consecutive samples**. Chrome receives the pointer position every fourth sample.

### The six-click rehearsal

The rat reaches **Name**, **Ticker** and **Description**. After each click the [browser driver](computer/chrome.mjs) checks the focused field and types a preset string. The next three clicks select the artwork, review the draft and rehearse creation. Software supplies the field order and text. The controller gets coordinates, never the words on the page.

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

Each recording contains 2,124 head positions over 21.24 simulated seconds, seven attempts and six clicks. Time spent typing or waiting for Chrome falls outside the simulation clock. Ten misses on any control stop the run.

## Check it yourself

**Checking a video?** Save the matching `proof.json` next to the video. For a finalized launch, you can also download the run under **Proof** on [ratbrain.dev](https://ratbrain.dev/). The final card shows the file’s SHA-256. Compare it with the value printed by the command below, or append the printed hash as a second argument for an exact check.

```sh
npm run movie:verify -- proof.json
```

The [video verifier](operator/movie/verify.mjs) checks the six clicks and the recorded holds. An offline rehearsal ends there. For a launch, install the issuer dependencies with `npm --prefix issuer ci --ignore-scripts` first. The verifier also reads the finalized transaction and mint from Solana, checks both signatures and compares the instruction, slot and Token-2022 metadata. The QR code on a launch points to the Solana Explorer transaction. A rehearsal QR points to these instructions.

The on-chain record proves the creation. The local movement log lets you reproduce the rat’s behaviour. Solana does not independently attest to the physical origin of a click.

From the repository root, inspect the recorded link and both rehearsals with Node.js. These checks need no wallet or API key.

```sh
node tools/verify.mjs docs/first-link.json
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

For a live exploration sample, open **Proof → Export run** after the first completed reach. Save the download as `reach.json` and run `node tools/verify.mjs reach.json`. The export contains one reach and recent activity. Check `reach.hit` to see whether that reach ended in a link, a scroll or a miss.

After [installing the runtime](#running-it), rerun the physics from the recorded goals instead of trusting the stored positions.

```powershell
.venv\Scripts\python.exe tools/replay.py docs/first-link.json
.venv\Scripts\python.exe tools/replay.py docs/run.json
.venv\Scripts\python.exe tools/replay.py docs/shuffled.json
```

On the original Windows setup each command reproduced all 2,124 skull positions within one micrometre per coordinate. Small numerical differences can accumulate on a different CPU or library version. A matching replay establishes consistency with the model. It cannot authenticate the person who recorded the run.

## Where the launch boundary sits

In **Rehearsal**, the final click builds a SOL-paired Pump `create_v2` instruction locally. The [offline module](solana/README.md) checks all 16 accounts and 117 instruction bytes against a fixed reference. The mint and wallet slots use inert placeholders. Even a successful rehearsal leaves the signature count at zero.

A transaction on Solana would have its own signature and mint address. The repeated digest in these recordings only identifies the rehearsal instruction.

The [operator desk](docs/HANDOFF.md) is a separate local program. It can submit a real transaction. Opening the website, replaying a run or connecting a wallet cannot authorize it.

1. A local operator authorizes one creation for the connected wallet. The rat must complete the first five controls.
2. The [transaction planner](issuer/README.md) builds a single SOL-paired Pump creation with the connected wallet as creator and no initial purchase. The operator reviews the simulated cost and approves that exact message in the wallet.
3. The rat has one attempt at the final hold. A miss cancels the run. A valid click still has to pass the movement, metadata, cost and expiry checks.
4. The local service adds the mint signature and records an attempt before sending. It checks the transaction and mint on Solana before reporting finality. An uncertain result blocks a second submission.

The [end-to-end test](operator/test/wallet-flow.mjs) uses a disposable test wallet and a simulated network. It exercises approval and cancellation without sending funds. The [operator notes](docs/HANDOFF.md) cover the separate setup, optional RPC endpoint and recovery after a lost response. A recorded click alone cannot establish that a transaction landed.

## Running it

For a fresh checkout, install Google Chrome, Node.js 24 and Python 3.12. From the repository root on Windows, run

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r simulation/requirements.txt
npm ci
npm start
```

Open [the local experiment](http://127.0.0.1:4737). **Restart** repeats the layout. **Shuffle** becomes available once a run finishes. After the initial setup, you can start it on Windows by double-clicking **Start Ratbrain.cmd**.

The weights, fonts and artwork are bundled. Installation needs internet access. The rehearsal runs offline on the CPU with WebGL 2 for the viewer. On macOS and Linux use `python3` and `.venv/bin/python` for the Python steps. Only Windows has been tested. Set `RAT_PYTHON` to select another Python executable.

### Try the reader without publishing a feed

The [browser test](explore/test/journey.mjs) fixes the random draws so you can repeat a short sequence. The physics still has to earn the inputs. The first two commands work offline after installation. The third requests public articles.

```sh
node --test explore/test/drive.test.mjs
node explore/test/journey.mjs
node explore/test/journey.mjs --live
```

### Test the form and local wallet flow

For the control rules, instruction checks and complete browser journey, run

```sh
npm test
npm run test:browser
```

To run the isolated transaction and wallet tests, install the two separate packages with their lockfiles. These tests do not need a funded account.

```sh
npm --prefix issuer ci --ignore-scripts
npm --prefix desk ci --ignore-scripts
npm --prefix desk run build
npm --prefix issuer test
npm --prefix desk test
npm run test:launch
npm run test:wallet
```

## How the live feed works

To record an offline practice run after installation, make sure FFmpeg and FFprobe are on the path and run `npm run movie:rehearse`. The MP4 and proof are saved in `runs/rehearsal/`. The [recorder](operator/movie/capture.mjs) captures the isolated Chrome form and measured joints. The video renders the model at 1080p60, interpolating poses within each reach. Its audio is synthesized. It never records the host desktop, microphone or wallet window.

The [explorer process](explore/publish.mjs) runs the physics and reader on the host machine. It sends model readings and changes to the browser image over an authenticated WebSocket. A [Cloudflare Worker](site/worker.mjs) distributes that feed to viewers. The [observer](public/observer.js) has no route for sending commands to the rat. **Pause** and **Restart** on a recording only affect your own playback.

The reader checks its connection every 25 seconds. A quiet feed gives way to the recorded rehearsal. If a launch feed drops mid-run, viewers can return to the reader after a short grace period. A gap in the stream says nothing about the outcome of a transaction.

The local rehearsal runs on `127.0.0.1:4737`, shares a simulation across its tabs and releases Chrome and Python shortly after the last viewer leaves. The launch desk listens on `127.0.0.1:4740`.

A fork can run the offline rehearsal and reader tests locally without credentials. Publishing a feed requires your own hosting and private publisher credential. The [site build](site/build.mjs) bundles public assets separately from the local operator code.

## Forking it

To give the rat another task, start with [the form](computer/form.html), [the controls](computer/control.mjs) and [the browser driver](computer/chrome.mjs). For a different reach, change the cue in `target()`. To change how long the rat must hold still, update [the experiment](computer/run.mjs), [the verifier](tools/verify.mjs) and their tests together. Keep the original recordings tied to the original rules.

## Research and credits

The idea of watching an animal model browse the web came from [Flybrain’s September 2026 experiment](https://github.com/fruitflydev/flycoinrh/tree/16e24dec5da1b05c92d1803905ee5616c76446e2). Flybrain used a fruit fly wiring map. Ratbrain starts with rat movement data.

- **2024 · Virtual rodent.** [Aldarondo and colleagues](https://www.nature.com/articles/s41586-024-07633-4) compared the activity of an artificial movement controller with recordings from freely moving rats.
- **2026 · SCAMPER.** [Sirbu and colleagues](https://arxiv.org/abs/2610.27279) trained a controller using 842 five-second clips of rat movement. Their [demonstrations](https://aidansirbu.com/SCAMPER-site/) include the walking and rearing task we use here.
- **16 December 2026 · Mouse brain anatomy.** [Mitra and colleagues](https://www.nature.com/articles/s41586-026-11381-y) report roughly 25,000 individual neuron reconstructions across mouse brains. This is anatomical context. The mouse atlas supplies no data to Ratbrain.

Ratbrain models movement. It does not reconstruct a rat’s brain neuron by neuron. The [research notes](docs/research.md) explain the distinction. The [model and asset credits](simulation/NOTICE.md) identify the checkpoint, its license and our changes.

Wikipedia excerpts are adapted from contributors to the linked articles under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). NASA Science excerpts link to their original pages. Ratbrain is independent of the research teams, publishers and Flybrain.
