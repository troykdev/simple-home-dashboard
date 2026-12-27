// Copies dist/ to a web server over SSH. Run it with `npm run deploy`, which builds first.
// Where it goes is set in .env.deploy.local (gitignored); see .env.deploy.example.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const root = fileURLToPath(new URL('..', import.meta.url))
const envFile = `${root}.env.deploy.local`

function fail(message) {
  console.error(message)
  process.exit(1)
}

if (!existsSync(envFile)) fail('No .env.deploy.local found. Copy .env.deploy.example to .env.deploy.local and fill it in.')
const { DEPLOY_HOST: host = '', DEPLOY_PATH: path = '', DEPLOY_AFTER: after = '' } = parseEnv(readFileSync(envFile, 'utf8'))

// Everything already in DEPLOY_PATH is deleted, so be strict about what it can be.
if (!/^[\w.-]+(@[\w.-]+)?$/.test(host) || host.startsWith('-')) fail('DEPLOY_HOST should look like user@hostname.')
if (!/^(\/[\w-][\w.-]*){2,}$/.test(path)) fail('DEPLOY_PATH should be a full path to a folder used only for this site, like /var/www/dashboard.')

const ssh = (command, options) => execFileSync('ssh', [host, command], { stdio: 'inherit', ...options })

// A mistyped path such as a home folder must not be emptied: only accept a folder that is empty or
// already holds a site.
const checkPath = `cd '${path}' && test -w . || { echo "Can't write to ${path}" >&2; exit 1; }
if [ -n "$(ls -A)" ] && [ ! -f index.html ]; then
  echo "${path} has files in it but no index.html, so it doesn't look like a site. Not touching it." >&2; exit 1
fi`

try {
  const stage = ssh(`${checkPath}\nmktemp -d`, { stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8' }).trim()
  if (!/^\/[\w./-]+$/.test(stage)) fail(`Unexpected staging folder: ${stage}`)

  try {
    execFileSync('scp', ['-qr', 'dist/.', `${host}:${stage}/`], { cwd: root, stdio: 'inherit' })
    // The temporary folder is private to its owner, and rsync would copy that onto the site's own
    // folder and lock the web server out, so the permissions are set here instead.
    ssh(`test -f '${stage}/index.html' && rsync -rltp --delete --chmod=D755,F644 '${stage}/' '${path}/'`)
  } finally {
    ssh(`rm -rf '${stage}'`)
  }

  console.log(`Deployed to ${host}:${path}`)
  if (after) {
    ssh(after)
    console.log('Ran DEPLOY_AFTER.')
  }
} catch (err) {
  fail(`Deploy failed: ${err.message}`)
}
