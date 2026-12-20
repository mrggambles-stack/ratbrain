// One offline, reproducible Pump instruction. No transaction, RPC or wallet.
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { accounts as template, creator, creatorHex } from './fixture.mjs'

const config = Object.freeze({
  name: 'Ratbrain',
  symbol: 'RATBRAIN',
  uri: 'https://ratbrain.invalid/metadata.json'
})
const pump = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'
const token2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const hash = data => createHash('sha256').update(data).digest('hex')
// Covers all account addresses, order and flags plus the program and exact
// instruction bytes. Review changes against the Pump IDL before upgrading.
const expected = '22daf00bb44201eeca1015e29034ef48be73b833d40bee1acfdc373a1bf5ad60'

function check(ok, reason) {
  if (!ok) throw new Error('Rehearsal rejected: ' + reason)
}

// The server only needs the 117-byte payload and fixed public account metas.
// Keep the full SDK, including its network and wallet features, out of it.
function encode() {
  function borshString(str) {
    const bytes = Buffer.from(str, 'utf8')
    const length = Buffer.alloc(4)
    length.writeUInt32LE(bytes.length)
    return Buffer.concat([length, bytes])
  }
  return Buffer.concat([
    Buffer.from('d6904cec5f8b31b4', 'hex'),
    borshString(config.name), borshString(config.symbol), borshString(config.uri),
    Buffer.from(creatorHex, 'hex'),
    Buffer.alloc(11)
  ])
}

// Decode independently of the SDK. Only accept this exact create_v2 variant.
function decode(data) {
  const discriminator = hash('global:create_v2').slice(0, 16)
  check(data.subarray(0, 8).toString('hex') === discriminator, 'expected create_v2')
  let offset = 8
  const readString = expectedValue => {
    check(offset + 4 <= data.length, 'missing string length')
    const size = data.readUInt32LE(offset)
    offset += 4
    check(size === Buffer.byteLength(expectedValue), 'unexpected field size')
    const value = data.subarray(offset, offset + size).toString('utf8')
    check(value === expectedValue, 'unexpected metadata')
    offset += size
    return value
  }
  const name = readString(config.name)
  const symbol = readString(config.symbol)
  const uri = readString(config.uri)
  check(data.subarray(offset, offset + 32).toString('hex') === creatorHex, 'creator')
  offset += 32
  // Mayhem and cashback flags, u64 creator fee override, holder reward flag.
  check(data.subarray(offset).equals(Buffer.alloc(11)), 'options or trailing bytes')
  return { name, symbol, uri }
}

function inspect(program, accounts, dataBase64) {
  const mint = template[0][0]
  const user = template[5][0]
  check(program === pump, 'program')
  check(Array.isArray(accounts) && accounts.length === 16, 'account count')
  check(accounts[0]?.[0] === mint && accounts[5]?.[0] === user, 'signer placeholders')
  check(accounts[7]?.[0] === token2022, 'token program')
  check(typeof dataBase64 === 'string' && dataBase64.length === 156, 'payload size')
  const fields = decode(Buffer.from(dataBase64, 'base64'))
  const sha256 = hash(JSON.stringify([program, accounts, dataBase64]))
  check(sha256 === expected, 'instruction bytes or account metas changed')
  return {
    network: 'offline', status: 'unsigned', submitted: false, signatures: 0,
    blockhash: null, feePayer: null,
    instruction: 'create_v2', instructionCount: 1, program,
    ...fields,
    placeholders: { mint, creator, user },
    accounts, dataBase64, sha256
  }
}

export async function rehearse(...args) {
  check(args.length === 0, 'custom inputs are disabled')
  return inspect(pump, structuredClone(template), encode().toString('base64'))
}

export function verifyReceipt(receipt) {
  check(receipt && typeof receipt === 'object', 'missing receipt')
  const verified = inspect(receipt.program, receipt.accounts, receipt.dataBase64)
  check(isDeepStrictEqual(receipt, verified), 'receipt fields changed')
  return true
}
