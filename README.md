# Ratbrain

Can a virtual rat operate a computer? In this experiment, a trained movement model steers a real Chrome cursor through six targets on a local Solana token form. Hold a pose for one simulated second and the browser gets a click. Miss and the rat has to try again.

![The virtual rat rearing to reach the ticker field in a local Chrome session](docs/experiment.png)

**Local rehearsal only.** The last click builds and checks an unsigned Pump instruction. There is no wallet, private key, RPC connection, transaction submission or token creation. The browser runs a local replica of a creation form in a fresh, offline session.

## Watch a run

On the configured Windows machine, double-click **Start Ratbrain.cmd**. Leave the launcher open while watching. The dashboard runs at [127.0.0.1:4737](http://127.0.0.1:4737).

1. Open **Experiment**. Compare the rat's head position with the pointer in the computer view. Watch the hold indicator reset if it drifts off target.
2. After completion, open **Proof** and select **Export run** to keep the measurements. The next run replaces the current record.
3. Select **Shuffle** to move all four input rows. The controller receives the new locations and must reach them from scratch. **Restart** keeps the layout.
4. Open **Research** for the control rules and links to the underlying work.

All tabs share one local experiment. Closing the last tab releases the simulation and its browser after a short grace period. The server can stay open without an active run.

## What makes a click

- **A script selects the goal.** It measures the next field in Chrome, converts a point inside its bounds into a physical target and resets the simulated rat for that trial. The rat never sees field names or a screenshot.
- **The model produces movement.** A CPU port of SCAMPER's trained `walk_rear` controller drives 38 actuators in MuJoCo. The 3D rat follows the simulated skeleton. The activity display shows 32 motor channels. This is a model of movement, not a reconstructed biological brain.
- **The head steers the pointer.** At 100 Hz the system samples the skull position. In the 500 × 340 browser, the pointer uses rounded, bounded coordinates `(350x, 184 − 1150y)` with positions in metres. Chrome receives a movement every four samples.
- **A hold earns a click.** The skull must stay within 14 mm horizontally and 27 mm vertically of the cue, with the projected cursor inside the field for 100 consecutive samples. A failed five-second trial moves the cue within that control. Ten misses stop the run. There is no automatic success.
- **Software handles the text.** After Chrome confirms a click and focus, a script types predefined copy. The other targets select local artwork, review the draft and rehearse the instruction. The model does not compose text, choose token parameters, browse other sites or trade.

## Fresh installation

Tested on Windows with Node.js 24, Python 3.12 and Google Chrome. Run these commands from the repository root. The weights, fonts and artwork are already in the repository. Package installation needs internet access. The experiment runs locally afterward.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r simulation/requirements.txt
npm ci
npm start
```

Open [the local dashboard](http://127.0.0.1:4737). Use Ctrl+C to stop a server started in the terminal. On macOS or Linux use `python3` and `.venv/bin/python` for the Python steps. These platforms have not been tested. Set `RAT_PYTHON` to override the Python executable if needed.

## Check the evidence

The [default recording](docs/run.json) and [shuffled recording](docs/shuffled.json) each contain six browser clicks and 2,124 skull samples across seven trials. Each one includes a missed attempt. The recordings are examples for verification. The dashboard starts a new simulation.

```powershell
npm test
npm run test:browser
node tools/verify.mjs docs/run.json
node tools/verify.mjs docs/shuffled.json
.venv\Scripts\python.exe tools/replay.py docs/run.json
.venv\Scripts\python.exe tools/replay.py docs/shuffled.json
```

The JavaScript verifier checks the weights fingerprint, targets, timing, recorded clicks, draft and unsigned receipt. Python reruns the model from the recorded goals and compares each head coordinate with a tolerance of one micrometre. Hardware and library differences can compound across steps. The checks establish consistency. They cannot independently authenticate who ran the experiment.

## Explore the code

| Path | Purpose |
| --- | --- |
| [simulation](simulation/NOTICE.md) | Research sources, weights, native physics and CPU inference |
| [computer](computer/run.mjs) | Goal selection, trials, Chrome inputs and captured frames |
| [public](public/index.html) | Dashboard, local fonts and articulated 3D renderer |
| [solana](solana/README.md) | Offline instruction, receipt and optional official SDK comparison |
| [server.mjs](server.mjs) | Loopback server, session lifecycle, event stream and downloads |
| [tools](tools/verify.mjs) | Recording verification, physics replay and tensor extraction |

Ratbrain is an independent experiment. See [research and asset credits](simulation/NOTICE.md) for the SCAMPER paper, model provenance, modifications and third-party licenses.
