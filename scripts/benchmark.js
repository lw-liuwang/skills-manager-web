import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const moduleUrl = process.argv[2] ? pathToFileURL(resolve(process.argv[2])) : new URL('../src/server.js', import.meta.url);
const { createApp } = await import(moduleUrl);
const temporaryRoot = process.env.TMPDIR || join(homedir(), '.cache', 'skills-manager-web-tests');
await fs.mkdir(temporaryRoot, { recursive: true });
const root = await fs.mkdtemp(join(temporaryRoot, 'benchmark-'));
const app = await createApp({ homeDir: join(root, 'home'), dataDir: join(root, 'data') });
const count = 1000;

async function measure(action, samples = 15) {
  await action();
  const times = [];
  for (let i = 0; i < samples; i++) {
    const start = performance.now();
    await action();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return { samples, medianMs: times[Math.floor(samples / 2)], p95Ms: times[Math.ceil(samples * 0.95) - 1] };
}

try {
  const agent = app.manager.agent('codex');
  for (let offset = 0; offset < count; offset += 32) {
    await Promise.all(Array.from({ length: Math.min(32, count - offset) }, async (_, index) => {
      const name = `skill-${offset + index}`;
      const path = join(agent.path, name);
      await fs.mkdir(path, { recursive: true });
      await fs.writeFile(join(path, 'SKILL.md'), `---\nname: ${name}\ndescription: Example skill.\n---\n# Instructions\nRead the file.\n`);
    }));
  }
  const base = (await app.listen(0)).replace('localhost', '127.0.0.1');
  const document = await measure(async () => {
    assert.equal((await app.manager.agentDocument('codex', 'skill-500')).name, 'skill-500');
  });
  const httpDocument = await measure(async () => {
    const response = await fetch(`${base}/api/agents/codex/document?path=skill-500`);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).name, 'skill-500');
  });
  const snapshot = await measure(async () => {
    assert.equal((await app.manager.snapshot()).agents[0].skills.length, count);
  }, 5);
  console.log(JSON.stringify({ node: process.version, skills: count, document, httpDocument, snapshot }, null, 2));
} finally {
  await app.close();
  await fs.rm(root, { recursive: true, force: true });
}
