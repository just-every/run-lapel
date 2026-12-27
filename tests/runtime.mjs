import {queuedEntrypoint} from '@runeditrun/rer/queued-entry';
const queued=await queuedEntrypoint(import.meta.url,'verify:runtime');if(queued!==null)process.exit(queued);
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { stripVTControlCharacters } from 'node:util'
import { cp, mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('..', import.meta.url))
const wrangler = join(project, 'node_modules/wrangler/bin/wrangler.js')
// Wrangler writes .wrangler beside the config it is given. Run the emitted
// Worker from a copy in the same layout, with its own migrated store, so the
// build stays exactly as packaged and the checkout's local data is never read.
const workspace = await realpath(await mkdtemp(join(tmpdir(), 'lapel-runtime-')))
const persist = join(workspace, 'state')
const config = join(workspace, 'dist/server/wrangler.json')
const options = { cwd: workspace, env: {
  ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false',
  WRANGLER_CACHE_DIR: join(workspace, 'cache'), WRANGLER_LOG_PATH: join(workspace, 'logs'), WRANGLER_REGISTRY_PATH: join(workspace, 'registry'),
} }
let worker
let output = ''
// Wrangler owns the ephemeral socket; consume its actual advertised address.
let origin
try {
  for (const path of ['dist/server', 'dist/client', 'migrations/core']) {
    await cp(join(project, path), join(workspace, path), { recursive: true })
  }
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', persist, '--config', config], { ...options, stdio: 'pipe' })
  worker = spawn(process.execPath, [wrangler, 'dev', '--inspector-port', '0', '--local', '--persist-to', persist, '--ip', '127.0.0.1', '--config', config, '--port', '0'], { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
  worker.stdout.on('data', chunk => { output += chunk })
  worker.stderr.on('data', chunk => { output += chunk })
  let ready = false
  for (let attempt = 0; attempt < 120; attempt++) {
    if (worker.exitCode !== null) throw new Error(output)
    origin ??= stripVTControlCharacters(output).match(/Ready on (http:\/\/127\.0\.0\.1:[1-9]\d*)/)?.[1]
    try { ready = origin && (await fetch(`${origin}/health`)).ok } catch {}
    if (ready) break
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  assert.ok(ready, output)
  const health = await (await fetch(`${origin}/health`)).json()
  assert.equal(health.status, 'ok')
  assert.equal(health.ok, true)
  assert.deepEqual(Object.keys(health.deployment ?? {}).sort(), ['fingerprint', 'sourceSha', 'versionId'])
  const document = await fetch(origin)
  assert.equal(document.status, 200)
  const branding = JSON.parse(await readFile(new URL('../src/branding.json', import.meta.url)))
  assert.ok((await document.text()).includes(branding.name))
  for (const path of ['/missing', '/health/extra', '/api', '/api/missing']) {
    assert.equal((await fetch(`${origin}${path}`)).status, 404, path)
  }
  console.log('Checked the emitted Worker health, installed homepage and missing routes')
} finally {
  if (worker) {
    worker.kill('SIGTERM')
    await new Promise(resolve => worker.exitCode !== null ? resolve() : worker.once('exit', resolve))
  }
  await rm(workspace, { recursive: true, force: true })
}
