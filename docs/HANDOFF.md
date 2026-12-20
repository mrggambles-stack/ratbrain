# Ratbrain project notes

The local `main` branch tracks the [public GitHub repository](https://github.com/mrggambles-stack/ratbrain). The [public site](https://ratbrain.dev/) is read-only. Publishing the site and code does not authorize creating a token.

## Open and inspect

- Double-click **Start Ratbrain.cmd** on the configured Windows machine. Use **Proof** to export a completed run before restarting.
- The [README](../README.md) covers fresh installation, operation and the two independent recording checks.
- The browser is separate from personal Chrome sessions. Keep offline routing, isolated storage, fixed local content and the loopback-only server intact.
- Cursor motion and hold decisions use model outputs. Goal order, cue placement, typing and artwork are scripted. Preserve those distinctions in public copy.
- The local [Solana fixture](../solana/README.md) includes inert accounts and a deliberately invalid metadata URL. It is unsuitable for submission.

## Operator workflow

The operator uses [ratbrain.dev](https://ratbrain.dev/), including [token metadata](https://ratbrain.dev/ratbrain.json) and [artwork](https://ratbrain.dev/artwork.png). After starting the desk, run `node operator/check.mjs --desk` on the host. This reads the local state, checks for existing launch records, compares the desk and public metadata with the checkout, and checks the Solana network and Pump program. It does not request a signature or build a transaction. The live cost and wallet compatibility still require a separate wallet review.

The local desk can submit a real creation transaction. Use **Open Launch Desk.cmd** on the configured PC. The HTTP service binds to loopback on port 4740. Connecting a compatible Solana wallet supplies its public address. There is no HTTP action to authorize the launch. Keep the local authorization command, broadcast credential, run journal and signing session off the public site.

On a fresh checkout follow the rehearsal setup first. Install with `npm --prefix issuer ci --ignore-scripts`, `npm --prefix desk ci --ignore-scripts`, then `npm --prefix desk run build`. The app uses the public Solana RPC by default. Set the local process variable `RAT_SOLANA_RPC` to an HTTPS endpoint if needed. Never put an RPC key in the HTML or repository. A separate operator must configure their own feed, metadata and creator terms before using a fork.

Only after an explicit request, the operator can run `node operator/authorize.mjs --approve-one-create PUBLIC_CREATOR_ADDRESS` with the exact connected wallet. This starts the first five reaches, then prompts for transaction review. Creation is SOL-paired with no initial buy, no optional modes and the connected wallet as creator. The preflight limit is 0.02 SOL including fees and account deposits. This is an application simulation check, not a spending limit enforced by the chain.

1. Confirm the name, ticker, description, image, optional links, pair, creator fee destination, reward mode, initial purchase and total spending limit. Verify the connected wallet's public address. Never request a recovery phrase or private key.
2. Prepare durable metadata and a fresh mint for a separate operator session. Build a single creation transaction with the official Pump SDK. Recheck current program requirements and permissions first. Decode the actual accounts, metadata, options and costs for review.
3. Simulate without broadcasting. Show the operator how much SOL is needed and any failures. Test expiry, missed holds, lost connections, duplicate events and restarts with a mock transport.
4. Only after explicit launch authorization, obtain local signatures for the reviewed transaction. Keep it private and short-lived. Require the same run's final hold before allowing a single submission. A final miss, change, expiry or restart cancels the attempt. Never let a viewer release a transaction.
5. Verify the transaction outcome and mint on Solana. Resolve uncertain outcomes before any retry. Keep the movement trace, mint address and public transaction signature together. Record what the controller, script and wallet each did.

Before any send the desk writes `.operator/attempt.json` with exclusive creation. A restarted desk only checks this recorded signature and never resends. Treat any uncertain outcome as unresolved. Do not remove the journal. Inspect the finalized transaction, mint and blockhash status independently. Signed bytes and wallet credentials are never written to the journal.

For a no-network end-to-end test use `npm run test:wallet`. Its test account is created in memory and the fake connection has no send method. It runs the real Chrome and MuJoCo components, verifies the wallet response, cancels a review, simulates one send and checks the restart lock.

See [Pump coin creation](https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/COIN_CREATION.md), [fees](https://pump.fun/docs/fees), [platform terms](https://pump.fun/docs/terms-and-conditions) and [Solana simulation](https://solana.com/developers/docs/rpc/http/simulatetransaction).

## Verification on Windows

The desk captures the isolated form and poses during the actual operator run. Keep FFmpeg and FFprobe installed and the desk open while it encodes. Once Solana finality and the mint have been checked, the desk offers private downloads for `runs/launch/Ratbrain.mp4` and `runs/launch/proof.json`. The same folder includes the last frame and file checksums. An unsigned rehearsal writes to `runs/rehearsal/` instead.

For an interrupted export, keep the original `.operator/` folder intact. Restarting the desk checks the recorded signature. Alternatively, `npm run movie:recover` reads the saved capture and independently checks the original transaction and mint before rendering. It cannot submit a transaction. A failed or uncertain creation gets no finalized video. Never share the private operator directory.

The control and offline instruction tests passed. Chrome completed the normal and rearranged layouts with six clicks in each. The verifier rejected a changed trace. Physics replay reproduced all 2,124 observations in each form recording and all 276 in the first link. The browser checks covered keyboard controls, small and large viewports, downloads and the end-to-end form. Mobile checks used Chrome viewport emulation.

On 20 December 2026 the wallet rehearsal checked the displayed links and decoded the name, symbol and metadata URI from the unsigned instruction. The test also cancelled a review and recovered from a simulated lost acknowledgment without a duplicate submission. A separate local LiteSVM check used public program and account data from Solana slot 483879539 and a disposable test payer. The unsigned simulation produced Token-2022 metadata for Ratbrain, RATBRAIN and `https://ratbrain.dev/ratbrain.json`. Its simulated debit was 7,860,880 lamports. Repeat the live cost check with the connected creator before signing. No wallet authorization or transaction submission took place on mainnet.

For any change to the model, calibration, target bounds or action sequence, rerun the complete browser test and verify fresh exported logs. Keep existing evidence tied to its exact model and code version. Check the contents of the source download before any future publication.
