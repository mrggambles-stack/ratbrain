# Ratbrain transaction planner

The local operator prepares a single SOL-paired Pump `create_v2` instruction with the official JavaScript SDK. The connected wallet pays network and account costs and is named as creator. There is no purchase, extra transfer, Mayhem mode, cashback or holder-reward election. The planner never calls a broadcast method.

## Sequence

1. `prepareLaunch({connection,wallet,uri})` checks Solana mainnet, creates an in-memory mint keypair and compiles a versioned transaction. The wallet signs first. The mint is the second required signer. The operator must supply the verified HTTPS metadata URI.
2. The quote reports the connected wallet balance and its simulated change in lamports. That change already includes the network fee. The maximum allowed simulated debit is 20,000,000 lamports (0.02 SOL). The cap is a local preflight check. Other transactions affecting the wallet can invalidate the estimate.
3. `acceptWallet(signedBase64)` checks the exact reviewed message and wallet signature locally and returns one single-use function. The wallet response must leave the mint signature empty. A stale blockhash requires a new review.
4. The operator must verify the rat's final hold before calling that function. The planner rechecks the network and repeats the unsigned simulation. If the cost changed or the blockhash is expiring, the run stops. Only after those checks does the planner add the mint signature. No simulation endpoint receives signatures.
5. The operator owns one-time submission and reconciliation. Once the network reports finality, `verifyFinalized` checks the transaction against a fresh SDK reconstruction, verifies both signatures and checks the funded Token-2022 mint and metadata extension.

A wallet that supports v0 `signTransaction` without submitting is required. Never use `signAndSendTransaction` in this workflow. The operator can call `cancel()` to invalidate an outstanding approval. Never log a signed payload or write key material to disk.

## Reproduce offline

From the repository root, run

```sh
npm --prefix issuer ci --ignore-scripts
npm --prefix issuer test
```

The tests use disposable local keypairs, a fake network and an encoded Token-2022 account. They do not contact a wallet extension, simulate on mainnet or submit funds. The test connection has no broadcast method.

The SDK is pinned in the lockfile. Keep install scripts disabled. The optional `bigint-buffer` native binding is unused so its JavaScript fallback notice is expected. Two transitive dependencies to monitor are `bigint-buffer` and the `stream-json` parser pulled in by Jayson. The planner uses neither that native binding nor Jayson's server stream. Recheck advisories before upgrading.

References include [Pump instruction accounts and arguments](https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/COIN_CREATION.md), [Solana transaction simulation](https://solana.com/developers/docs/rpc/http/simulatetransaction) and [Solana finalized transactions](https://solana.com/docs/rpc/http/gettransaction).
