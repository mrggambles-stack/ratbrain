# Ratbrain project notes

The local `main` branch tracks the private [GitHub repository](https://github.com/mrggambles-stack/ratbrain). Keep the repository private until the owner requests a public release. The experiment is an offline rehearsal. No coin has been created or authorized.

## Open and inspect

- Double-click **Start Ratbrain.cmd** on the configured Windows machine. Use **Proof** to export a completed run before restarting.
- The [README](../README.md) covers fresh installation, operation and the two independent recording checks.
- The browser is separate from personal Chrome sessions. Keep offline routing, isolated storage, fixed local content and the loopback-only server intact.
- Cursor motion and hold decisions use model outputs. Goal order, cue placement, typing and artwork are scripted. Preserve those distinctions in public copy.
- The local [Solana fixture](../solana/README.md) includes inert accounts and a deliberately invalid metadata URL. It is unsuitable for submission.

## Proposed launch flow

This is a design proposal. The repository contains no live launcher. Keep any future operator controls separate from the observer site, its downloadable source bundle and its restart and shuffle actions.

1. Confirm the name, ticker, description, image, optional links, pair, creator fee destination, reward mode, initial purchase and total spending limit. Verify the connected wallet's public address. Never request a recovery phrase or private key.
2. Prepare durable metadata and a fresh mint for a separate operator session. Build a single creation transaction with the official Pump SDK. Recheck current program requirements and permissions first. Decode the actual accounts, metadata, options and costs for review.
3. Simulate without broadcasting. Show the operator how much SOL is needed and any failures. Test expiry, missed holds, lost connections, duplicate events and restarts with a mock transport.
4. Only after explicit launch authorization, obtain local signatures for the reviewed transaction. Keep it private and short-lived. Require the same run's final hold before allowing a single submission. A miss, change, expiry or restart cancels the attempt. Never let a viewer release a transaction.
5. Verify the transaction outcome and mint on Solana. Resolve uncertain outcomes before any retry. Keep the movement trace, mint address and public transaction signature together. Record what the controller, script and wallet each did.

See [Pump coin creation](https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/COIN_CREATION.md), [fees](https://pump.fun/docs/fees), [platform terms](https://pump.fun/docs/terms-and-conditions) and [Solana simulation](https://solana.com/developers/docs/rpc/http/simulatetransaction).

## Verification on Windows

The control and offline instruction tests passed. Chrome completed the normal and rearranged layouts with six clicks in each. The verifier rejected a changed trace. Physics replay reproduced all 2,124 observations for each included recording. The browser checks covered keyboard controls, small and large viewports, downloads and the end-to-end form. Mobile checks used Chrome viewport emulation. No physical phone or live blockchain was used.

For any change to the model, calibration, target bounds or action sequence, rerun the complete browser test and verify fresh exported logs. Keep existing evidence tied to its exact model and code version. Check the contents of the source download before any future publication.
