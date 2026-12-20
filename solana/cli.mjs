import { readFile } from 'node:fs/promises'
import { rehearse, verifyReceipt } from './index.mjs'

const args = process.argv.slice(2)
if (args.length === 0) {
  console.log(JSON.stringify(await rehearse(), null, 2))
} else if (args.length === 2 && args[0] === '--verify') {
  const receipt = JSON.parse((await readFile(args[1], 'utf8')).replace(/^\uFEFF/, ''))
  verifyReceipt(receipt)
  console.log('Verified offline create_v2 fixture', receipt.sha256)
} else {
  console.error('Usage: node cli.mjs [--verify receipt.json]')
  process.exitCode = 2
}
