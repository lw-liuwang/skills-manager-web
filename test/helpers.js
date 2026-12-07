import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server.js';

const temporaryRoot = process.env.TMPDIR || join(homedir(), '.cache', 'skills-manager-web-tests');

export async function writeSkill(path, name = 'writing-notes', description = 'Write clear notes.', content = '# Notes\n\nUse concrete examples.\n') {
  await fs.mkdir(path, { recursive: true });
  await fs.writeFile(join(path, 'SKILL.md'), `---\nname: ${name}\ndescription: ${description}\n---\n\n${content}`);
  return path;
}

export async function fixture(t) {
  await fs.mkdir(temporaryRoot, { recursive: true });
  const root = await fs.mkdtemp(join(temporaryRoot, 'app-'));
  const homeDir = join(root, 'home');
  const dataDir = join(root, 'data');
  await fs.mkdir(join(homeDir, '.codex', 'skills'), { recursive: true });
  const app = await createApp({ homeDir, dataDir });
  const base = (await app.listen(0)).replace('localhost', '127.0.0.1');
  t.after(async () => {
    await app.close();
    await fs.rm(root, { recursive: true, force: true });
  });
  async function request(path, method = 'GET', data, headers = {}) {
    const response = await fetch(base + path, {
      method,
      headers: { ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: method === 'GET' ? undefined : JSON.stringify(data || {}),
    });
    return { status: response.status, data: await response.json() };
  }
  async function importSkill(path) {
    const preview = await request('/api/preview', 'POST', { kind: 'local', reference: path });
    assert.equal(preview.status, 200, JSON.stringify(preview.data));
    const installed = await request('/api/install', 'POST', { previewId: preview.data.id, paths: preview.data.skills.map(skill => skill.relativePath) });
    assert.equal(installed.status, 201, JSON.stringify(installed.data));
    return installed.data[0];
  }
  return { root, homeDir, dataDir, app, base, request, importSkill };
}
