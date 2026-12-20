// Account metas reproduced with Pump SDK 4.3.1. The two signer slots (*) are
// deliberately un-signable from a wallet. See test/sdk-parity.mjs for seeds.
// Each tuple is [address, isSigner, isWritable]. SOL quote, no extra accounts.
export const accounts = [
  ["CKZzkSySs9aH4BoWZCdqGyNXinTYZhVrQBFnnmCyYGPx",true,true], // mint*
  ["TSLvdd1pWpHVjahSpsvCXUbgwsL3JAcvokwaKt1eokM",false,false], // mint authority
  ["F6Z4frTsfkL524S2H5eiGWaB5Ai3pQNm2D2y4f6nAAmf",false,true], // bonding curve
  ["C8zoMCQAXRCgvnijmGN5iC9A7DccMjPr2DaJSgrti7Ko",false,true], // associated bonding curve
  ["4wTV1YmiEkRvAtNtsSGPtUrqRYQMe5SKy2uB4Jjaxnjf",false,false], // global
  ["5yrU7F1V8KX91kNA4FR77X2hsmBRLMjov49tLpLDtNV",true,true], // user*
  ["11111111111111111111111111111111",false,false], // system program
  ["TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",false,false], // Token-2022
  ["ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",false,false], // associated token program
  ["MAyhSmzXzV1pTf7LsNkrNwkWKTo4ougAJ1PPg47MD4e",false,true], // Mayhem program
  ["13ec7XdrjF3h3YcqBTFDSReRcUFwbCnJaAQspM4j6DDJ",false,false], // global params
  ["BwWK17cbHxwWBKZkUYvzxLcNQ1YVyaFezduWbtm2de6s",false,true], // SOL vault
  ["9whRVLhuNMVfFqJ2UH3GqPrsifEFu8iQ2iVeRXLrVveb",false,true], // Mayhem state
  ["4HH4FNFhLi65dTiaxHdnuV5qAg4jXPumjphKWU2k36it",false,true], // Mayhem token vault
  ["Ce6TQqeHC9p8KetsN6JsjHK7UTZk7nasjjnr7XxXp9F1",false,false], // event authority
  ["6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P",false,false], // Pump program
]
accounts.forEach(Object.freeze)
Object.freeze(accounts)

export const creator = 'AvgjxNGf74upF2dABxWdx81C1BFz5wbjzQ4kRbjCLo3i'
export const creatorHex = '9379e669eeaa37f23807fcbfaa8f4ede18582c3e6a5bd519ac65e949299cb77d'
