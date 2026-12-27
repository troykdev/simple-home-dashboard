// Creates src/dashboard.config.ts from the example on first run. The real config is gitignored
// because it describes someone's home, so a fresh clone doesn't have one. Never overwrites.
import { constants, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const example = fileURLToPath(new URL('../src/dashboard.config.example.ts', import.meta.url))
const config = fileURLToPath(new URL('../src/dashboard.config.ts', import.meta.url))

try {
  copyFileSync(example, config, constants.COPYFILE_EXCL)
  console.log('Created src/dashboard.config.ts from the example. Edit it to list your own entities.')
} catch (err) {
  if (err.code !== 'EEXIST') throw err
}
