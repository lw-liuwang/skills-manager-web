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

test('keeps legacy libraries readable and persists ordered groups across skill mutations', async t => {
  const f = await fixture(t);
  await fs.writeFile(join(f.dataDir, 'library.json'), JSON.stringify({ version: 1, skills: [] }));
  const legacy = await createApp({ homeDir: f.homeDir, dataDir: f.dataDir });
  assert.deepEqual((await legacy.manager.snapshot()).groups, []);
  await legacy.manager.close();
  const first = await f.importSkill(await writeSkill(join(f.root, 'first'), 'first'));
  const second = await f.importSkill(await writeSkill(join(f.root, 'second'), 'second'));
  const values = { name: 'Document quality', instructions: 'Inspect before editing.', steps: [{ skillId: second.id, note: 'Produce findings.' }, { skillId: first.id, note: 'Use the findings.' }] };
  const created = await f.request('/api/groups', 'POST', values);
  assert.equal(created.status, 201);
  const id = created.data.id;
  const unrelated = await f.importSkill(await writeSkill(join(f.root, 'third'), 'third'));
  await f.request(`/api/skills/${first.id}/update`, 'POST');
  await f.request(`/api/skills/${unrelated.id}`, 'DELETE');
  assert.deepEqual((await f.request('/api/state')).data.groups[0].steps, values.steps);
  const updated = await f.request(`/api/groups/${id}`, 'PUT', { ...values, name: 'Edited group', steps: [...values.steps].reverse() });
  assert.equal(updated.status, 200);
  const restarted = await createApp({ homeDir: f.homeDir, dataDir: f.dataDir });
  const saved = (await restarted.manager.snapshot()).groups[0];
  assert.equal(saved.name, 'Edited group');
  assert.equal(saved.instructions, values.instructions);
  assert.deepEqual(saved.steps, [...values.steps].reverse());
  await restarted.manager.close();
});

test('shares skills between groups and prevents dangling references without removing deployment on group deletion', async t => {
  const f = await fixture(t);
  const skill = await f.importSkill(await writeSkill(join(f.root, 'source')));
  const first = (await f.request('/api/groups', 'POST', { name: 'First', steps: [{ skillId: skill.id }] })).data;
  const second = (await f.request('/api/groups', 'POST', { name: 'Second', steps: [{ skillId: skill.id }] })).data;
  await f.request(`/api/skills/${skill.id}/deploy`, 'POST', { agentId: 'codex' });
  assert.equal((await f.request(`/api/skills/${skill.id}`, 'DELETE')).status, 409);
  assert.equal((await f.request(`/api/groups/${first.id}`, 'DELETE')).status, 200);
  assert.ok((await fs.lstat(join(f.homeDir, '.codex/skills', skill.slug))).isSymbolicLink());
  const snapshot = (await f.request('/api/state')).data;
  assert.equal(snapshot.skills.length, 1);
  assert.deepEqual(snapshot.groups.map(group => group.id), [second.id]);
  assert.equal((await f.request(`/api/skills/${skill.id}`, 'DELETE')).status, 409);
  await f.request(`/api/groups/${second.id}`, 'PUT', { name: 'Second', steps: [] });
  await f.request(`/api/skills/${skill.id}/undeploy`, 'POST', { agentId: 'codex' });
  assert.equal((await f.request(`/api/skills/${skill.id}`, 'DELETE')).status, 200);
});

test('exports portable ordered groups and imports them against different library IDs atomically', async t => {
  const first = await fixture(t);
  const second = await fixture(t);
  const a = await first.importSkill(await writeSkill(join(first.root, 'one'), 'one'));
  const b = await first.importSkill(await writeSkill(join(first.root, 'two'), 'two'));
  const created = (await first.request('/api/groups', 'POST', { name: 'Review flow', instructions: 'Keep the handoff.', steps: [{ skillId: b.id, note: 'Read.' }, { skillId: a.id, note: 'Edit.' }] })).data;
  const portable = (await first.request(`/api/groups/${created.id}/export`)).data;
  assert.deepEqual(portable, { version: 1, groups: [{ name: 'Review flow', instructions: 'Keep the handoff.', steps: [{ skill: 'two', note: 'Read.' }, { skill: 'one', note: 'Edit.' }] }] });
  assert.ok(!JSON.stringify(portable).includes(a.id));
  const missing = await second.request('/api/groups/import', 'POST', portable);
  assert.equal(missing.status, 400);
  assert.deepEqual((await second.request('/api/state')).data.groups, []);
  const importedA = await second.importSkill(await writeSkill(join(second.root, 'one'), 'one'));
  const importedB = await second.importSkill(await writeSkill(join(second.root, 'two'), 'two'));
  const result = await second.request('/api/groups/import', 'POST', portable);
  assert.equal(result.status, 201);
  assert.deepEqual(result.data[0].steps, [{ skillId: importedB.id, note: 'Read.' }, { skillId: importedA.id, note: 'Edit.' }]);
  assert.equal((await second.request('/api/groups/import', 'POST', portable)).status, 409);
  const invalidBatch = { version: 1, groups: [{ name: 'Valid', steps: [] }, { name: 'Invalid', steps: [{ skill: 'not-installed' }] }] };
  assert.equal((await second.request('/api/groups/import', 'POST', invalidBatch)).status, 400);
  assert.equal((await second.request('/api/state')).data.groups.length, 1);
  assert.deepEqual((await second.request('/api/groups/export')).data, portable);
});

test('validates group names, references, duplicate members, notes and import versions', async t => {
  const f = await fixture(t);
  const skill = await f.importSkill(await writeSkill(join(f.root, 'source')));
  for (const input of [{ name: '', steps: [] }, { name: 'Broken', steps: null }, { name: 'Broken', steps: [{ skillId: 'missing' }] },
    { name: 'Broken', steps: [{ skillId: skill.id }, { skillId: skill.id }] }, { name: 'Broken', instructions: {}, steps: [] },
    { name: 'Broken', steps: [{ skillId: skill.id, note: 1 }] }]) {
    assert.equal((await f.request('/api/groups', 'POST', input)).status, 400);
  }
  const saved = await f.request('/api/groups', 'POST', { name: 'Name', steps: [] });
  assert.equal(saved.status, 201);
  assert.equal((await f.request('/api/groups', 'POST', { name: ' name ', steps: [] })).status, 409);
  assert.equal((await f.request(`/api/groups/${saved.data.id}/deploy`, 'POST', { agentId: 'codex' })).status, 400);
  assert.equal((await f.request('/api/groups/missing/export')).status, 404);
  assert.equal((await f.request('/api/groups/missing', 'DELETE')).status, 404);
  assert.equal((await f.request('/api/groups/import', 'POST', { version: 2, groups: [] })).status, 400);
  assert.equal((await f.request('/api/state')).data.groups.length, 1);
});

test('preflights whole-group deployment and removal while preserving existing files and owned links', async t => {
  const f = await fixture(t);
  const one = await f.importSkill(await writeSkill(join(f.root, 'one'), 'one'));
  const two = await f.importSkill(await writeSkill(join(f.root, 'two'), 'two'));
  const group = (await f.request('/api/groups', 'POST', { name: 'Pair', steps: [{ skillId: one.id }, { skillId: two.id }] })).data;
  const firstPath = join(f.homeDir, '.codex/skills', one.slug);
  const secondPath = await writeSkill(join(f.homeDir, '.codex/skills', two.slug), 'existing', 'Keep this file.');
  assert.equal((await f.request(`/api/groups/${group.id}/deploy`, 'POST', { agentId: 'codex' })).status, 409);
  await assert.rejects(fs.lstat(firstPath), { code: 'ENOENT' });
  await f.request(`/api/skills/${one.id}/deploy`, 'POST', { agentId: 'codex' });
  assert.equal((await f.request(`/api/groups/${group.id}/undeploy`, 'POST', { agentId: 'codex' })).status, 409);
  assert.ok((await fs.lstat(firstPath)).isSymbolicLink());
  assert.match(await fs.readFile(join(secondPath, 'SKILL.md'), 'utf8'), /Keep this file/);
  await fs.rm(secondPath, { recursive: true });
  const deployed = await f.request(`/api/groups/${group.id}/deploy`, 'POST', { agentId: 'codex' });
  assert.deepEqual(deployed.data, { changed: 1, total: 2 });
  assert.deepEqual((await f.request(`/api/groups/${group.id}/deploy`, 'POST', { agentId: 'codex' })).data, { changed: 0, total: 2 });
  assert.equal(await fs.realpath(secondPath), join(f.dataDir, 'skills', two.id));
  assert.deepEqual((await f.request(`/api/groups/${group.id}/undeploy`, 'POST', { agentId: 'codex' })).data, { changed: 2, total: 2 });
  assert.deepEqual((await f.request(`/api/groups/${group.id}/undeploy`, 'POST', { agentId: 'codex' })).data, { changed: 0, total: 2 });
  assert.equal((await f.request('/api/state')).data.groups.length, 1);
});

test('rolls back new group links on a filesystem failure and leaves preexisting deployments in place', async t => {
  const f = await fixture(t);
  const skills = [];
  for (const name of ['one', 'two', 'three']) skills.push(await f.importSkill(await writeSkill(join(f.root, name), name)));
  const group = (await f.request('/api/groups', 'POST', { name: 'Trio', steps: skills.map(skill => ({ skillId: skill.id })) })).data;
  await f.request(`/api/skills/${skills[0].id}/deploy`, 'POST', { agentId: 'codex' });
  const symlink = fs.symlink.bind(fs);
  let calls = 0;
  t.mock.method(fs, 'symlink', async (...args) => {
    if (++calls === 2) throw Object.assign(new Error('Injected filesystem failure'), { code: 'EACCES' });
    return symlink(...args);
  });
  assert.equal((await f.request(`/api/groups/${group.id}/deploy`, 'POST', { agentId: 'codex' })).status, 403);
  assert.equal(await fs.realpath(join(f.homeDir, '.codex/skills/one')), join(f.dataDir, 'skills', skills[0].id));
  for (const name of ['two', 'three']) await assert.rejects(fs.lstat(join(f.homeDir, '.codex/skills', name)), { code: 'ENOENT' });
});

test('restores removed group links when batch removal fails', async t => {
  const f = await fixture(t);
  const one = await f.importSkill(await writeSkill(join(f.root, 'one'), 'one'));
  const two = await f.importSkill(await writeSkill(join(f.root, 'two'), 'two'));
  const group = (await f.request('/api/groups', 'POST', { name: 'Pair', steps: [{ skillId: one.id }, { skillId: two.id }] })).data;
  await f.request(`/api/groups/${group.id}/deploy`, 'POST', { agentId: 'codex' });
  const unlink = fs.unlink.bind(fs);
  let calls = 0;
  t.mock.method(fs, 'unlink', async (...args) => {
    if (++calls === 2) throw Object.assign(new Error('Injected filesystem failure'), { code: 'EACCES' });
    return unlink(...args);
  });
  assert.equal((await f.request(`/api/groups/${group.id}/undeploy`, 'POST', { agentId: 'codex' })).status, 403);
  for (const skill of [one, two]) assert.equal(await fs.realpath(join(f.homeDir, '.codex/skills', skill.slug)), join(f.dataDir, 'skills', skill.id));
});
