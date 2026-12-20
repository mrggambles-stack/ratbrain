# Solana rehearsal

The last step of Ratbrain's browser exercise encodes one Pump `create_v2` instruction for a SOL pair. The server then decodes it, checks all 16 ordered account metas and the complete payload against a fixed digest, and returns an unsigned JSON receipt. No runtime packages or network connection are required for this module.

The rehearsal never assembles a transaction. There is no wallet, fee payer, recent blockhash, signature, purchase or submission path. The mint and user signer slots and creator are intentionally inert program-derived placeholders. The metadata URI uses the reserved `.invalid` suffix. None of those addresses is a Ratbrain token or deposit destination. The creator options and other flags are zeroed for this fixture only.

## Reproduce the receipt

From this directory with Node 22.15 or newer, run

```sh
npm test
node cli.mjs > receipt.json
node cli.mjs --verify receipt.json
```

The last command expects a raw receipt. For a larger experiment export, extract just its receipt object. In JavaScript, `verifyReceipt(receipt)` from `./index.mjs` returns true or throws.

The digest covers the UTF-8 bytes of `JSON.stringify([program, accounts, dataBase64])`. Each account tuple is `[base58Address, isSigner, isWritable]`. The final string is Base64 of the 117 instruction bytes. The checked digest is

```text
22daf00bb44201eeca1015e29034ef48be73b833d40bee1acfdc373a1bf5ad60
```

The same rehearsal always produces the same digest. It establishes instruction consistency. It cannot tell you who moved the cursor, when an experiment ran, or whether any chain accepted a transaction. Review the separate movement log for that run.

## Optional independent SDK check

```sh
npm ci --include=dev --ignore-scripts
npm run test:sdk
```

The comparison uses the pinned official Pump SDK 4.3.1 and Solana web3.js 1.99.0 in a test process with network and signing calls blocked. It derives the three placeholder addresses with public seeds, assembles the instruction locally and checks every byte, key and permission. The SDK may report optional native bindings or a deprecated Node dependency. The default test suite and the app require none of these development packages.

The SDK's transitive dependencies had npm security advisories at verification on 20 December 2026. Keep that optional check isolated from secrets, untrusted input and live signing. Recheck the dependency tree before any production integration.

## Before any future launch

A live release requires a separate, explicit decision and separate implementation. Review current program and SDK versions, issuer identity, metadata, mint, fee recipient, token options and maximum costs with the owner. Validate any future transaction independently in an isolated rehearsal, simulate against current state, obtain authorization for the exact action and reconcile final chain status before considering retries. Never use this fixture as live configuration.

References include Pump's [coin creation instructions](https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/COIN_CREATION.md) and Solana's [instructions](https://solana.com/developers/docs/core/instructions) and [program-derived addresses](https://solana.com/developers/docs/core/pda).
