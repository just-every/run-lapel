import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packagingConfig } from './delivery/base/package.mjs';
import { loadSetupManifest } from './delivery/base/setup-manifest.mjs';
import { deploymentSpec } from './delivery/base/spec.mjs';

const flags = process.argv.slice(2);
if (flags.some(flag => !['--check', '--metadata-only'].includes(flag))) {
  throw new Error('Usage: node scripts/build-deployment-spec.mjs [--check] [--metadata-only]');
}

const root = fileURLToPath(new URL('../', import.meta.url));
const config = JSON.parse(await readFile(join(root, 'packaging.json'), 'utf8'));
const { project, workflow, setup } = packagingConfig(config);
const selected = await loadSetupManifest(root, setup, config.artifact.specInputs.mail);
const json = value => `${JSON.stringify(value, null, 2)}\n`;
const outputs = {
  'rer-project.json': json({ ...project, setup: { path: selected.path, sha256: selected.sha256 } }),
  '.github/workflows/rer-managed.yml': workflow,
};
if (!flags.includes('--metadata-only')) {
  outputs['management/integration/deployment-spec.json'] = json(await deploymentSpec(root, config.artifact.specInputs));
}

for (const [name, bytes] of Object.entries(outputs)) {
  const path = join(root, name);
  if (flags.includes('--check')) {
    if (await readFile(path, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
    }) !== bytes) {
      throw new Error(`${name} is missing or stale. Regenerate it with node scripts/build-deployment-spec.mjs${name.startsWith('management/') ? ' after the build' : ' --metadata-only'}.`);
    }
  } else {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  }
}
console.log(`${flags.includes('--check') ? 'Checked' : 'Wrote'} ${Object.keys(outputs).join(', ')}`);
