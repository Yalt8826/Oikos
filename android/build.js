// Builds the signed Android app: android/out/oikos.apk
//
// Bubblewrap's library writes the Android project; this script builds and signs it, because
// Bubblewrap's own command only accepts JDK 17. Raise appVersionCode in twa-manifest.json
// before building an app that should replace an installed one.
//
// enableSiteSettingsShortcut has to stay true: without that activity the app crashes on opening.
//
// Needs JDK 17 or 21, the Android SDK, and the signing key (see README).
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import bubblewrap from '@bubblewrap/core'

const { ConsoleLog, TwaGenerator, TwaManifest } = bubblewrap
const here = import.meta.dirname
const icons = join(here, '../client/public/icons')
const sdk = process.env.ANDROID_HOME ?? join(homedir(), 'Android/Sdk')
const signing = process.env.OIKOS_SIGNING_DIR ?? join(homedir(), '.config/oikos/signing')
const javaHome = process.env.OIKOS_JAVA_HOME ?? findJava()

function findJava() {
  const jdks = join(homedir(), '.jdks')
  const found = readdirSync(jdks).find((name) => /^jdk-(17|21)\./.test(name))
  if (!found) throw new Error('No JDK 17 or 21 in ~/.jdks. Set OIKOS_JAVA_HOME.')
  return join(jdks, found)
}

const newestBuildTools = readdirSync(join(sdk, 'build-tools'))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  .at(-1)
const tool = (name) => join(sdk, 'build-tools', newestBuildTools, name)
const env = { ...process.env, JAVA_HOME: javaHome, ANDROID_HOME: sdk }
const run = (command, args, options = {}) =>
  execFileSync(command, args, { env, stdio: ['ignore', 'inherit', 'inherit'], ...options })

/** Android hides the browser bar only if the site names the key that signed the app. */
function checkSigner(apk) {
  const report = execFileSync(tool('apksigner'), ['verify', '--print-certs', apk], {
    env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const signer = report.match(/SHA-256 digest: ([0-9a-f]{64})/)?.[1]
  const links = readFileSync(join(here, '../client/public/.well-known/assetlinks.json'), 'utf8')
  if (!signer || !links.replaceAll(':', '').toLowerCase().includes(signer)) {
    throw new Error(`assetlinks.json does not name the key that signed this app (${signer}).`)
  }
}

// Bubblewrap only takes icons by address, so lend it ours from this machine.
const server = createServer((request, response) => {
  response.setHeader('Content-Type', 'image/png')
  response.end(readFileSync(join(icons, basename(request.url))))
}).listen(0, '127.0.0.1')
await new Promise((ready) => server.once('listening', ready))
const iconAddress = `http://127.0.0.1:${server.address().port}`

const project = mkdtempSync(join(tmpdir(), 'oikos-android-'))
try {
  const settings = JSON.parse(readFileSync(join(here, 'twa-manifest.json'), 'utf8'))
  const manifest = new TwaManifest({
    ...settings,
    iconUrl: `${iconAddress}/icon-512.png`,
    maskableIconUrl: `${iconAddress}/maskable-512.png`,
    signingKey: { path: '', alias: '' }, // signed below, not by Gradle
    generatorApp: 'oikos',
  })
  const problem = manifest.validate()
  if (problem) throw new Error(`twa-manifest.json: ${problem}`)
  await new TwaGenerator().createTwaProject(project, manifest, new ConsoleLog('bubblewrap'))

  run('sh', ['gradlew', 'assembleRelease', '--no-daemon', '--quiet'], { cwd: project })

  const out = join(here, 'out')
  mkdirSync(out, { recursive: true })
  const aligned = join(project, 'aligned.apk')
  const unsigned = join(project, 'app/build/outputs/apk/release/app-release-unsigned.apk')
  run(tool('zipalign'), ['-f', '-p', '4', unsigned, aligned])
  const apk = join(out, 'oikos.apk')
  run(tool('apksigner'), [
    'sign',
    ...['--ks', join(signing, 'oikos.jks'), '--ks-key-alias', 'oikos'],
    ...['--ks-pass', `file:${join(signing, 'password')}`],
    ...['--out', apk, aligned],
  ])
  checkSigner(apk)
  console.log(`Built ${apk}`)
} finally {
  server.close()
  rmSync(project, { recursive: true, force: true })
}
