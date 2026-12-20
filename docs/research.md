# How a rat moves a cursor

[Watch Ratbrain](https://ratbrain.mrggambles.workers.dev/) · [Inspect a run](run.json) · [Read the controller](../simulation/rat.py) · [Model credits](../simulation/NOTICE.md)

**What would happen if a one-second pose counted as a mouse click?** In a published experiment, a virtual rat learned to walk up to a target, rear onto its hind legs and hold its head there. Ratbrain puts a browser control at the other end of that movement.

Watch the head as the rat rises. It can reach the right height, lean a little too far and lose the click. The useful measurement is how long it stays in range without a break.

## From real movements to a virtual rat

In 2024, Diego Aldarondo and colleagues trained an artificial neural network to move a simulated rat. They compared its activity with recordings from the motor cortex and sensorimotor striatum of rats performing similar movements. Some patterns in the model helped predict the recordings. [The Nature paper](https://www.nature.com/articles/s41586-024-07633-4) and [Harvard’s account of the collaboration with Google DeepMind](https://news.harvard.edu/gazette/story/2024/06/want-to-make-robots-more-agile-take-a-lesson-from-a-rat/) explain that comparison.

In 2026, Aidan Sirbu and colleagues used movement recordings from that work to train **SCAMPER**. Their [dataset description](https://arxiv.org/html/2610.27279v2#A2) reports 842 five-second clips. Multiple cameras tracked 23 points on the animals’ bodies 50 times a second. An initial model learned to imitate those movements. The researchers then trained a compact controller and taught it tasks including rearing up to reach a target.

You can see the original [rearing demonstration](https://aidansirbu.com/SCAMPER-site/) alongside the team’s walking and foraging experiments. Ratbrain uses their [trained `walk_rear` checkpoint](https://huggingface.co/datasets/sirbu/SCAMPER/tree/ff440931c862122554ffb3908eb8fa4fd4f8dc0e/checkpoints/walk_rear/scamper). The browser task, pointer calibration and browsing incentives are our additions.

## Inside one reach

| Stage | What changes |
| --- | --- |
| Choose a target | Software measures a control in Chrome and converts its location into a point in the rat’s arena. The movement model receives the target and body measurements. It has no access to the words on the screen. |
| Plan a movement | A task network proposes 16 adjustments. A second network estimates a starting movement from the current body state. Adding them gives a compact description of the next movement. |
| Move the body | A decoder combines those 16 values with 277 measurements of the simulated body to produce 38 motor commands. MuJoCo advances the body in five steps of two milliseconds each. |
| Measure the result | Each 10 milliseconds of simulation produces a new skull position. The browser receives the latest pointer position every four samples. The hold test uses every sample. |
| Act | During the form exercise the head must remain within 14 mm horizontally and 27 mm vertically of the target. Its projected pointer must also stay inside the intended control. Any miss resets the count. |

The [inference code](../simulation/rat.py), [physics loop](../simulation/engine.py) and [pointer rules](../computer/control.mjs) implement these steps. The network display shows values computed by an artificial controller. The motor strip plots the magnitudes of 32 of its 38 commands. Neither display measures neurons in a living animal.

### Why the fourth row matters

In the [first recording](run.json), the fourth row held the artwork button. In the [shuffled recording](shuffled.json), the same spot held the description. The first reach in both runs ended without a click. The rat’s longest continuous hold on that attempt lasted **0.86 seconds**. Moving the cue a little within the control led to a successful second attempt.

![The first attempt on row four falls short of the one-second threshold. The next attempt succeeds.](holds.svg)

The two first attempts have the same recorded skull trajectory. The model received the same physical target after a reset, even though the words on the page changed. This is a useful check on the control mechanism. Two deterministic replays cannot tell us how often a living rat would succeed.

Run `node docs/compare.mjs` from the repository root to compare every sample. The [replay tool](../tools/replay.py) can also run the model again from the recorded goals.

## The December mouse brain map

**Where do the branches of a neuron go?** Partha P. Mitra and colleagues addressed that question in [*The neuronal circuit architecture of mouse brains*](https://www.nature.com/articles/s41586-026-11381-y), published in *Nature* on **16 December 2026**. The BRAIN Initiative Cell Census Network reconstructed approximately **25,000 individual neurons** across mouse brains and combined those shapes with maps showing where different cell types sit and which regions their projections reach.

Think of a single neuron whose cell body is in one region and whose axon branches into several others. A map of cell locations tells you where that cell starts. Tracing its branches adds the destinations. The [Allen Institute’s illustrated overview](https://alleninstitute.org/news/the-largest-most-detailed-3d-wiring-diagram-of-the-mouse-brain-to-date-reconstructs-around-25-000-neurons) shows what those reconstructions look like.

The study spans the mouse brain at several scales. The figure of 25,000 counts reconstructed cells across specimens. It does not count all the cells in a mouse brain, or all the connections between them. Ratbrain uses this work as anatomical context. Its controller comes from the rat movement research above. It contains no mouse atlas data or reconstructed biological connectome.

## What we borrowed from Flybrain

The [September 2026 version of Flybrain](https://github.com/fruitflydev/flycoinrh/tree/16e24dec5da1b05c92d1803905ee5616c76446e2) let viewers watch an animal model browse the web. Its authors describe using a male fruit fly wiring map and mapping activity in selected nerve cells to browser actions. [Google Research’s account of the mapping project](https://research.google/blog/a-connectomics-milestone-mapping-the-complete-male-fruit-fly-brain/) explains the fly anatomy behind that approach.

The part we borrowed is the experiment. Give movement a visible consequence and let viewers see what happens when it fails. Flybrain’s [early browsing code](https://github.com/fruitflydev/flycoinrh/blob/16e24dec5da1b05c92d1803905ee5616c76446e2/roam.py#L618-L660) assigned positive feedback when the browser reached a different permitted page and negative feedback when it hit a restriction. Its authors chose novelty as a stand-in for a biological reward.

In Ratbrain, a software rule weighs unfamiliar links against scrolling further down the current page. Repeated visits make a link less novel. A successful reach can uncover more text or take the browser somewhere new. The labels **hunger** and **reward** describe numerical inputs to that rule. They say nothing about an animal’s feelings. The movement network’s trained weights stay fixed while the browser explores.

The explorer reads public articles in an isolated browser. The source link identifies the page. The model cannot type into that page, log in or interact with a wallet. The [form exercise](../computer/form.html) runs separately.

## Reuse and attribution

Ratbrain is independent of the research teams and Flybrain. The [research and asset notice](../simulation/NOTICE.md) records the exact source revisions, licenses and changes made for CPU inference. The [SCAMPER paper](https://arxiv.org/abs/2610.27279) and [upstream code](https://github.com/asirbu77/SCAMPER) describe the original experiments.
