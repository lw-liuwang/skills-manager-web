import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../src/server.js';
import { parseSkill } from '../src/manager.js';

const temporaryRoot = process.env.TMPDIR || join(homedir(), '.cache', 'skills-manager-web-tests');

async function writeSkill(path, name = 'writing-notes', description = 'Write clear notes.', content = '# Notes\n\nUse concrete examples.\n') {
  await fs.mkdir(path, { recursive: true });
  await fs.writeFile(join(path, 'SKILL.md'), `---\nname: ${name}\ndescription: ${description}\n---\n\n${content}`);
  return path;
}

async function fixture(t) {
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

test('reads quoted and multiline SKILL metadata without mixing in the body', () => {
  assert.deepEqual(parseSkill('---\nname: "clear-notes"\ndescription: >-\n  Write notes\n  with examples.\n---\n# A different heading', 'fallback'), { name: 'clear-notes', description: 'Write notes with examples.' });
  assert.deepEqual(parseSkill("---\nname: 'writer''s-notes'\ndescription: |\n  First line.\n  Second line.\n---\n", 'fallback'), { name: "writer's-notes", description: 'First line.\nSecond line.' });
  assert.deepEqual(parseSkill('# Standalone skill\n', 'fallback'), { name: 'Standalone skill', description: '' });
});

test('browses existing and nested agent skills without importing or modifying them', async t => {
  const f = await fixture(t);
  const source = await writeSkill(join(f.root, 'external'), 'existing-skill');
  const target = join(f.homeDir, '.codex/skills/existing-skill');
  await fs.symlink(source, target, 'dir');
  await writeSkill(join(f.homeDir, '.codex/skills/.system/helper'), 'system-helper');
  const snapshot = (await f.request('/api/state')).data;
  assert.equal(snapshot.skills.length, 0);
  const codex = snapshot.agents.find(agent => agent.id === 'codex');
  assert.deepEqual(codex.skills.map(skill => skill.name).sort(), ['existing-skill', 'system-helper']);
  assert.ok(codex.skills.every(skill => skill.managedId === null));
  const doc = await f.request('/api/agents/codex/document?path=existing-skill');
  assert.equal(doc.status, 200);
  assert.match(doc.data.markdown, /Use concrete examples/);
  assert.equal((await f.request('/api/agents/codex/document?path=../../external')).status, 404);
  assert.equal(await fs.readlink(target), source);
});

test('previews multiple local skills and copies only the selected skill with persistent metadata', async t => {
  const f = await fixture(t);
  const source = join(f.root, 'collection');
  await writeSkill(join(source, 'first'), 'first-skill');
  await writeSkill(join(source, 'second'), 'second-skill');
  await fs.writeFile(join(source, 'second', 'reference.txt'), 'A useful reference.');
  const preview = (await f.request('/api/preview', 'POST', { kind: 'local', reference: source })).data;
  assert.equal(preview.skills.length, 2);
  const response = await f.request('/api/install', 'POST', { previewId: preview.id, paths: ['second'] });
  assert.equal(response.status, 201);
  const skill = response.data[0];
  assert.equal(skill.name, 'second-skill');
  assert.equal(await fs.readFile(join(f.dataDir, 'skills', skill.id, 'reference.txt'), 'utf8'), 'A useful reference.');
  assert.ok(await fs.stat(join(source, 'first', 'SKILL.md')));
  assert.ok(await fs.stat(join(source, 'second', 'SKILL.md')));
  const metadata = JSON.parse(await fs.readFile(join(f.dataDir, 'library.json'), 'utf8'));
  assert.equal(metadata.skills.length, 1);
  assert.equal(metadata.skills[0].source.path, join(source, 'second'));
  const restarted = await createApp({ homeDir: f.homeDir, dataDir: f.dataDir });
  assert.equal((await restarted.manager.snapshot()).skills[0].name, 'second-skill');
  await restarted.manager.close();
});

test('deploys and removes its own links while keeping source files and unrelated skills', async t => {
  const f = await fixture(t);
  const source = await writeSkill(join(f.root, 'source'));
  const unrelated = await writeSkill(join(f.homeDir, '.codex/skills/another'), 'another');
  const skill = await f.importSkill(source);
  const target = join(f.homeDir, '.codex/skills', skill.slug);
  assert.equal((await f.request(`/api/skills/${skill.id}/deploy`, 'POST', { agentId: 'codex' })).status, 200);
  assert.equal(await fs.realpath(target), join(f.dataDir, 'skills', skill.id));
  assert.match(await fs.readFile(join(target, 'SKILL.md'), 'utf8'), /Write clear notes/);
  assert.equal((await f.request(`/api/skills/${skill.id}/deploy`, 'POST', { agentId: 'codex' })).status, 200);
  assert.equal((await f.request(`/api/skills/${skill.id}`, 'DELETE')).status, 409);
  assert.equal((await f.request(`/api/skills/${skill.id}/undeploy`, 'POST', { agentId: 'codex' })).status, 200);
  await assert.rejects(fs.lstat(target), { code: 'ENOENT' });
  assert.equal((await f.request(`/api/skills/${skill.id}`, 'DELETE')).status, 200);
  assert.ok(await fs.stat(join(source, 'SKILL.md')));
  assert.ok(await fs.stat(join(unrelated, 'SKILL.md')));
  assert.equal((await f.request('/api/state')).data.skills.length, 0);
});

test('refuses to overwrite an existing agent skill or remove a replacement directory', async t => {
  const f = await fixture(t);
  const skill = await f.importSkill(await writeSkill(join(f.root, 'source')));
  const target = await writeSkill(join(f.homeDir, '.codex/skills', skill.slug), 'user-owned', 'Keep this file.');
  assert.equal((await f.request(`/api/skills/${skill.id}/deploy`, 'POST', { agentId: 'codex' })).status, 409);
  assert.equal((await f.request(`/api/skills/${skill.id}/undeploy`, 'POST', { agentId: 'codex' })).status, 409);
  assert.match(await fs.readFile(join(target, 'SKILL.md'), 'utf8'), /Keep this file/);
  await fs.rm(target, { recursive: true });
  await f.request(`/api/skills/${skill.id}/deploy`, 'POST', { agentId: 'codex' });
  await fs.unlink(target);
  await writeSkill(target, 'replacement', 'Made outside the manager.');
  assert.equal((await f.request(`/api/skills/${skill.id}/undeploy`, 'POST', { agentId: 'codex' })).status, 409);
  assert.match(await fs.readFile(join(target, 'SKILL.md'), 'utf8'), /Made outside/);
});

test('updates from local source through a deployed link and keeps the old copy when the source is missing', async t => {
  const f = await fixture(t);
  const source = await writeSkill(join(f.root, 'source'));
  const skill = await f.importSkill(source);
  await f.request(`/api/skills/${skill.id}/deploy`, 'POST', { agentId: 'claude' });
  await writeSkill(source, 'writing-notes', 'Updated description.', '# New instructions\n');
  assert.equal((await f.request(`/api/skills/${skill.id}/update`, 'POST')).status, 200);
  const target = join(f.homeDir, '.claude/skills', skill.slug, 'SKILL.md');
  assert.match(await fs.readFile(target, 'utf8'), /New instructions/);
  assert.equal((await f.request('/api/state')).data.skills[0].description, 'Updated description.');
  await fs.rename(source, `${source}-moved`);
  assert.equal((await f.request(`/api/skills/${skill.id}/update`, 'POST')).status, 404);
  assert.match(await fs.readFile(target, 'utf8'), /New instructions/);
});

test('a duplicate in a batch leaves the entire library unchanged', async t => {
  const f = await fixture(t);
  const collection = join(f.root, 'collection');
  await writeSkill(join(collection, 'one'), 'same-name');
  await writeSkill(join(collection, 'two'), 'same-name');
  const preview = (await f.request('/api/preview', 'POST', { kind: 'local', reference: collection })).data;
  assert.equal((await f.request('/api/install', 'POST', { previewId: preview.id, paths: ['one', 'two'] })).status, 409);
  assert.equal((await f.request('/api/state')).data.skills.length, 0);
  assert.deepEqual(await fs.readdir(join(f.dataDir, 'skills')), []);
  assert.deepEqual(await fs.readdir(join(f.dataDir, 'tmp')), []);
});

test('rejects source links that escape the skill instead of copying external files', async t => {
  const f = await fixture(t);
  const source = await writeSkill(join(f.root, 'source'));
  const outside = join(f.root, 'private.txt');
  await fs.writeFile(outside, 'Not skill content');
  await fs.symlink(outside, join(source, 'reference.txt'));
  const preview = (await f.request('/api/preview', 'POST', { kind: 'local', reference: source })).data;
  const result = await f.request('/api/install', 'POST', { previewId: preview.id, paths: ['.'] });
  assert.equal(result.status, 422);
  assert.deepEqual(await fs.readdir(join(f.dataDir, 'skills')), []);
  assert.equal(await fs.readFile(outside, 'utf8'), 'Not skill content');
});

test('serializes duplicate install requests and rejects paths outside a preview', async t => {
  const f = await fixture(t);
  const source = await writeSkill(join(f.root, 'source'));
  const preview = (await f.request('/api/preview', 'POST', { kind: 'local', reference: source })).data;
  assert.equal((await f.request('/api/install', 'POST', { previewId: preview.id, paths: ['../private'] })).status, 400);
  const results = await Promise.all([
    f.request('/api/install', 'POST', { previewId: preview.id, paths: ['.'] }),
    f.request('/api/install', 'POST', { previewId: preview.id, paths: ['.'] }),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 404]);
  assert.equal((await f.request('/api/state')).data.skills.length, 1);
});

test('closing a preview waits for an already requested import', async t => {
  const f = await fixture(t);
  const source = await writeSkill(join(f.root, 'source'));
  const preview = (await f.request('/api/preview', 'POST', { kind: 'local', reference: source })).data;
  const installing = f.app.manager.install(preview.id, ['.']);
  const closing = f.app.manager.discardPreview(preview.id);
  const [imported] = await installing;
  await closing;
  assert.match(await fs.readFile(join(f.dataDir, 'skills', imported.id, 'SKILL.md'), 'utf8'), /Write clear notes/);
  assert.equal((await f.request('/api/state')).data.skills.length, 1);
});

test('can keep import staging outside the persistent library', async t => {
  const f = await fixture(t);
  const dataDir = join(f.root, 'separate-library');
  const tempDir = join(f.root, 'scratch');
  const separate = await createApp({ homeDir: f.homeDir, dataDir, tempDir });
  try {
    const source = await writeSkill(join(f.root, 'source'));
    const preview = await separate.manager.preview('local', source);
    const [skill] = await separate.manager.install(preview.id, ['.']);
    assert.match(await fs.readFile(join(dataDir, 'skills', skill.id, 'SKILL.md'), 'utf8'), /Write clear notes/);
    assert.deepEqual(await fs.readdir(tempDir), []);
    await assert.rejects(fs.stat(join(dataDir, 'tmp')), { code: 'ENOENT' });
  } finally { await separate.manager.close(); }
});

test('validates localhost requests, JSON and Git protocols at the HTTP boundary', async t => {
  const f = await fixture(t);
  const rejectedHost = await new Promise((resolve, reject) => {
    const request = httpRequest(f.base + '/api/state', { headers: { Host: 'attacker.example' } }, response => {
      response.resume();
      response.on('end', () => resolve(response.statusCode));
    });
    request.on('error', reject);
    request.end();
  });
  assert.equal(rejectedHost, 403);
  assert.equal((await f.request('/api/preview', 'POST', {}, { Origin: 'https://attacker.example' })).status, 403);
  assert.equal((await f.request('/api/preview', 'POST', {}, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await f.request('/api/preview', 'POST', { kind: 'local', reference: 12 })).status, 400);
  assert.equal((await f.request('/api/preview', 'POST', { kind: 'git', reference: 'file:///etc/passwd' })).status, 400);
  assert.equal((await f.request('/api/preview', 'POST', { kind: 'git', reference: 'https://token@example.com/repo' })).status, 400);
  assert.equal((await f.request('/api/install', 'POST', { previewId: 'anything', paths: [] })).status, 400);
  const html = await fetch(f.base + '/');
  assert.equal(html.status, 200);
  assert.match(html.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await html.text(), /技能库/);
});

test('serves the built UI with a fresh OpenUI style nonce and restricts asset paths', async t => {
  const f = await fixture(t);
  const first = await fetch(f.base + '/');
  const html = await first.text();
  const nonce = html.match(/name="openui-style-nonce" content="([^"]+)"/)?.[1];
  assert.ok(nonce);
  assert.notEqual(nonce, '__STYLE_NONCE__');
  assert.ok(first.headers.get('content-security-policy').includes(`'nonce-${nonce}'`));
  assert.ok(!first.headers.get('content-security-policy').includes('unsafe-inline'));
  const next = await fetch(f.base + '/');
  assert.ok(!(await next.text()).includes(`content="${nonce}"`));
  const script = html.match(/src="(\/assets\/[^\"]+\.js)"/)?.[1];
  assert.ok(script);
  const asset = await fetch(f.base + script);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('content-type'), /javascript/);
  assert.match(asset.headers.get('cache-control'), /immutable/);
  assert.equal((await f.request('/assets/%2e%2e%2fsrc%2fserver.js')).status, 404);
  assert.equal((await f.request('/src/server.js')).status, 404);
  assert.equal((await f.request('/package.json')).status, 404);
});
