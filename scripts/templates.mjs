// Only install the published blanks and training workbook. A filled return is private.
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'

const files = {
  'PHS-17-Mounting-Engineering-Return.xlsx': '6688cab8a508ea641a105d7c2c4c03a11eaeda442ce88262bb76fca14f0b0437',
  'PHS-22-Engineering-Return.xlsx': 'eb3aec9de007e882ee7b64297f57e110d2ea6cefe8139d411130aa6931f5aa16',
  'PHS-222-engineering-return.xlsx': 'cb6505a6529a1fa16bd2a51f373e05ebd2acdbe7fbed0557785ce3d94f8c3227',
  'PHS-Consolidated-Engineering-Return.xlsx': 'e550155492ac48ecaa435aed323b584f7b5219e9adb4ba95acbe3d7033a8ddd5',
  'PHS-Engineering-Clarifications.xlsx': '66d9a2aa72eecd8632c106f3e851dcdff43c7a21fabcd9995a09c8b29ed683c7',
  'PHS-SIMULATION-Workbook.xlsx': '421fdffbc32107ca38aacfd743bd38b389a983a3fac0cfabe4c3bfb1c3bd10a4'
}
const sources = [
  'https://pipehangers.co.in/',
  'https://raw.githubusercontent.com/ssathvick/pipehangers/2310a33a932ad38c1fe867c939ccea1665ad40df/public/'
]
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

async function download(name, digest) {
  const failures = []
  for (const base of sources) {
    try {
      const response = await fetch(base + name, {redirect: 'error', signal: AbortSignal.timeout(30000)})
      if (!response.ok) throw Error('HTTP ' + response.status)
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (sha256(bytes) !== digest) throw Error('Unexpected workbook checksum')
      return bytes
    } catch (error) {
      failures.push(error)
    }
  }
  throw new AggregateError(failures, 'Could not retrieve the matching release of ' + name)
}

for (const [name, digest] of Object.entries(files)) {
  const target = new URL('../public/' + name, import.meta.url)
  try {
    const existing = await readFile(target)
    if (sha256(existing) !== digest) {
      throw Error('Move the changed file public/' + name + ' to a private folder and run npm run prepare again.')
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    await writeFile(target, await download(name, digest), {flag: 'wx'})
  }
}
console.log('Verified all six PHS workbook downloads.')
