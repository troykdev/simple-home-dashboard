// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

/*
 * deploy.mjs finds its settings next to itself, so each test runs a copy in a temporary folder and
 * never sees a real .env.deploy.local. ssh and scp are replaced too: nothing leaves this machine.
 */
const FAKE_COMMANDS = `
const cp = require('node:child_process')
const fs = require('node:fs')
cp.execFileSync = (command, args) => {
  const line = [command, ...args].join(' ')
  fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify(line) + '\\n')
  if (process.env.FAKE_FAIL && line.includes(process.env.FAKE_FAIL)) throw new Error('fake failure')
  return '/tmp/tmp.stage\\n'
}
require('node:module').syncBuiltinESMExports()
`

let dir

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'deploy-test-'))
  mkdirSync(join(dir, 'scripts'))
  cpSync(fileURLToPath(new URL('./deploy.mjs', import.meta.url)), join(dir, 'scripts/deploy.mjs'))
  writeFileSync(join(dir, 'fake.cjs'), FAKE_COMMANDS)
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

function deploy(settings, failOn = '') {
  if (settings) {
    const lines = Object.entries(settings).map(([key, value]) => `${key}="${value}"`)
    writeFileSync(join(dir, '.env.deploy.local'), lines.join('\n'))
  }
  const log = join(dir, 'commands.log')
  const { status, stderr } = spawnSync(
    process.execPath,
    ['--require', join(dir, 'fake.cjs'), join(dir, 'scripts/deploy.mjs')],
    { encoding: 'utf8', env: { ...process.env, FAKE_LOG: log, FAKE_FAIL: failOn } },
  )
  const commands = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : []
  return { status, stderr, commands }
}

const good = { DEPLOY_HOST: 'user@host.invalid', DEPLOY_PATH: '/var/www/dashboard' }

describe('refuses to run', () => {
  it('without settings', () => {
    expect(deploy(null)).toMatchObject({ status: 1, commands: [], stderr: expect.stringContaining('.env.deploy.example') })
  })

  it.each(['', '/', '/var', 'var/www/site', '/var/www/', '/var/../etc', '/var/www/$HOME', "/var/www/a'b", '/var/www/a b'])(
    'with the folder "%s"',
    (path) => {
      const result = deploy({ ...good, DEPLOY_PATH: path })
      expect(result).toMatchObject({ status: 1, commands: [], stderr: expect.stringContaining('DEPLOY_PATH') })
    },
  )

  it.each(['', '-oProxyCommand=x', 'user@host; reboot', 'a@b@c'])('with the host "%s"', (host) => {
    const result = deploy({ ...good, DEPLOY_HOST: host })
    expect(result).toMatchObject({ status: 1, commands: [], stderr: expect.stringContaining('DEPLOY_HOST') })
  })
})

describe('deploying', () => {
  it('checks the folder, uploads, swaps the files in, cleans up, then runs DEPLOY_AFTER', () => {
    const { status, commands } = deploy({ ...good, DEPLOY_AFTER: 'restart-kiosk' })
    expect(status).toBe(0)
    expect(commands).toEqual([
      expect.stringContaining('! -f index.html'),
      'scp -qr dist/. user@host.invalid:/tmp/tmp.stage/',
      expect.stringMatching(/rsync .*--delete .*'\/tmp\/tmp\.stage\/' '\/var\/www\/dashboard\/'$/),
      "ssh user@host.invalid rm -rf '/tmp/tmp.stage'",
      'ssh user@host.invalid restart-kiosk',
    ])
  })

  it('leaves the live site alone when the upload fails, and still cleans up', () => {
    const { status, commands } = deploy({ ...good, DEPLOY_AFTER: 'restart-kiosk' }, 'scp ')
    expect(status).toBe(1)
    expect(commands.some((command) => command.includes('rsync'))).toBe(false)
    expect(commands.at(-1)).toContain("rm -rf '/tmp/tmp.stage'")
  })

  it('does nothing more when the folder check fails', () => {
    const { status, commands } = deploy(good, 'index.html')
    expect(status).toBe(1)
    expect(commands).toHaveLength(1)
  })
})
