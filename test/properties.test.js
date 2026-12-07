import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';
import { parseSkill, SkillManager } from '../src/manager.js';
import { fixture, writeSkill } from './helpers.js';

function random(seed) {
  return max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };
}

function permutations(items) {
  if (!items.length) return [[]];
  return items.flatMap((item, index) => permutations(items.filter((_, other) => other !== index)).map(rest => [item, ...rest]));
}

test('property: quoted metadata round trips across line endings, BOMs and body changes', () => {
  for (let seed = 1; seed <= 128; seed++) {
    const next = random(seed);
    const alphabet = ['a', ' ', "'", '"', ':', '\\', '文', 'é', '#', '-'];
    const name = Array.from({ length: 20 }, () => alphabet[next(alphabet.length)]).join('');
    const description = `Notes ${name}\nSecond line.`;
    for (const newline of ['\n', '\r\n']) {
      for (const bom of ['', '\uFEFF']) {
        const header = `${bom}---${newline}name: ${JSON.stringify(name)}${newline}description: ${JSON.stringify(description)}${newline}---${newline}`;
        for (const body of ['# Other name', 'name: ignored\ndescription: ignored']) {
          assert.deepEqual(parseSkill(header + body, 'fallback'), { name, description }, `seed=${seed}`);
        }
      }
    }
  }
});

test('property: document selection agrees with discovery across depth, skipped folders and links', async t => {
  const f = await fixture(t);
  const root = f.app.manager.agent('codex').path;
  const visible = [];
  const hidden = [];
  for (let depth = 1; depth <= 7; depth++) {
    const path = ['tree-' + depth, ...Array(depth - 1).fill('nested')].join('/');
    await writeSkill(join(root, path), `depth-${depth}`);
    (depth <= 5 ? visible : hidden).push(path);
  }
  for (const skip of ['.git', 'node_modules', '.cache']) {
    await writeSkill(join(root, skip, 'hidden'));
    hidden.push(`${skip}/hidden`);
  }
  await writeSkill(join(root, 'parent'), 'parent');
  await writeSkill(join(root, 'parent/child'), 'child');
  visible.push('parent');
  hidden.push('parent/child');
  const external = await writeSkill(join(f.root, 'external'), 'linked');
  await fs.symlink(external, join(root, 'linked'));
  visible.push('linked');
  await fs.symlink(root, join(root, 'cycle'));
  await fs.symlink(join(root, 'missing'), join(root, 'broken'));
  hidden.push('cycle/parent', 'broken', '../external', '/parent', 'parent/../linked', './parent', 'parent/');
  const snapshot = await f.app.manager.snapshot();
  assert.deepEqual(snapshot.agents[0].skills.map(skill => skill.relativePath).sort(), visible.sort());
  for (const path of visible) {
    const doc = await f.app.manager.agentDocument('codex', path);
    assert.equal(relative(root, doc.path), path);
    assert.match(doc.markdown, /Use concrete examples/);
  }
  for (const path of hidden) await assert.rejects(f.app.manager.agentDocument('codex', path), { status: 404 }, path);
});

test('property: a document read is independent of sibling count and invalid sibling documents', async t => {
  const f = await fixture(t);
  const root = f.app.manager.agent('codex').path;
  const target = await writeSkill(join(root, 'target'), 'target');
  for (const count of [1, 10, 100]) {
    for (let i = 0; i < count; i++) await writeSkill(join(root, `sibling-${i}`));
    const reads = [];
    const readFile = fs.readFile.bind(fs);
    const mock = t.mock.method(fs, 'readFile', async (path, ...args) => {
      reads.push(path);
      return readFile(path, ...args);
    });
    try {
      assert.equal((await f.app.manager.agentDocument('codex', 'target')).name, 'target');
      assert.ok(reads.length <= 2);
      assert.ok(reads.every(path => path === join(target, 'SKILL.md')));
    } finally { mock.mock.restore(); }
  }
  const invalid = await writeSkill(join(root, 'invalid'));
  await fs.writeFile(join(invalid, 'SKILL.md'), 'x'.repeat(1024 * 1024 + 1));
  assert.equal((await f.request('/api/agents/codex/document?path=target')).status, 200);
  for (const description of ['Changed.', 'Changed again.']) {
    await writeSkill(target, 'target', description);
    assert.equal((await f.app.manager.agentDocument('codex', 'target')).description, description);
  }
});

test('property: group deployment preserves foreign entries for every three-skill link state', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const skills = [];
  for (const name of ['one', 'two', 'three']) skills.push(await f.importSkill(await writeSkill(join(f.root, name), name)));
  const group = await manager.createGroup({ name: 'Group', steps: skills.map(skill => ({ skillId: skill.id })) });
  const targets = skills.map(skill => join(manager.agent('codex').path, skill.slug));
  for (let code = 0; code < 27; code++) {
    const states = [code % 3, Math.floor(code / 3) % 3, Math.floor(code / 9)];
    for (const remove of [false, true]) {
      for (let index = 0; index < targets.length; index++) {
        await fs.rm(targets[index], { recursive: true, force: true });
        if (states[index] === 1) await fs.symlink(manager.centralPath(skills[index]), targets[index]);
        if (states[index] === 2) await writeSkill(targets[index], 'foreign', 'Keep me.');
      }
      if (states.includes(2)) await assert.rejects(manager.deployGroup(group.id, 'codex', remove), { status: 409 });
      else {
        const changed = states.filter(state => state === (remove ? 1 : 0)).length;
        assert.deepEqual(await manager.deployGroup(group.id, 'codex', remove), { changed, total: 3 });
        assert.deepEqual(await manager.deployGroup(group.id, 'codex', remove), { changed: 0, total: 3 });
      }
      for (let index = 0; index < targets.length; index++) {
        const expected = states.includes(2) ? states[index] : remove ? 0 : 1;
        const label = `state=${code}, remove=${remove}, index=${index}`;
        if (expected === 0) await assert.rejects(fs.lstat(targets[index]), { code: 'ENOENT' }, label);
        if (expected === 1) assert.equal(await fs.realpath(targets[index]), manager.centralPath(skills[index]), label);
        if (expected === 2) assert.match(await fs.readFile(join(targets[index], 'SKILL.md'), 'utf8'), /Keep me/, label);
      }
    }
  }
});

test('property: deployment rolls back at each failure position and keeps earlier deployments', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const skills = [];
  for (const name of ['one', 'two', 'three', 'four']) skills.push(await f.importSkill(await writeSkill(join(f.root, name), name)));
  const group = await manager.createGroup({ name: 'Group', steps: skills.map(skill => ({ skillId: skill.id })) });
  const targets = skills.map(skill => join(manager.agent('codex').path, skill.slug));
  for (const remove of [false, true]) {
    for (let failure = 1; failure <= (remove ? 4 : 3); failure++) {
      for (let index = 0; index < targets.length; index++) {
        await fs.rm(targets[index], { recursive: true, force: true });
        if (remove || index === 0) await fs.symlink(manager.centralPath(skills[index]), targets[index]);
      }
      const operation = remove ? 'unlink' : 'symlink';
      const original = fs[operation].bind(fs);
      let calls = 0;
      const mock = t.mock.method(fs, operation, async (...args) => {
        if (++calls === failure) throw Object.assign(new Error('Injected failure'), { code: 'EACCES' });
        return original(...args);
      });
      try { await assert.rejects(manager.deployGroup(group.id, 'codex', remove), { code: 'EACCES' }); }
      finally { mock.mock.restore(); }
      for (let index = 0; index < targets.length; index++) {
        if (remove || index === 0) assert.equal(await fs.realpath(targets[index]), manager.centralPath(skills[index]));
        else await assert.rejects(fs.lstat(targets[index]), { code: 'ENOENT' });
      }
    }
  }
});

test('property: duplicate slugs roll back every earlier member of an import batch', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const root = join(f.root, 'collection');
  for (let duplicate = 1; duplicate <= 4; duplicate++) {
    const paths = [];
    for (let index = 0; index <= duplicate; index++) {
      const name = `item-${index}`;
      paths.push(name);
      await writeSkill(join(root, name), index === duplicate ? 'item-0' : name);
    }
    const preview = await manager.preview('local', root);
    await assert.rejects(manager.install(preview.id, paths), { status: 409 });
    assert.deepEqual(manager.skills, []);
    assert.deepEqual(await fs.readdir(manager.libraryDir), []);
    assert.deepEqual(await fs.readdir(manager.tempDir), []);
    await manager.discardPreview(preview.id);
  }
});

test('property: import rejects direct, directory, chained and prefix-confusable source escapes', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const source = await writeSkill(join(f.root, 'source'));
  const outside = await writeSkill(join(f.root, 'source-extra'), 'private', 'Keep me.');
  const secret = join(outside, 'SKILL.md');
  for (const directory of [false, true]) {
    for (const chained of [false, true]) {
      const link = join(source, 'reference');
      const intermediate = join(f.root, 'intermediate');
      const target = directory ? outside : secret;
      if (chained) await fs.symlink(target, intermediate);
      await fs.symlink(chained ? intermediate : target, link);
      const preview = await manager.preview('local', source);
      await assert.rejects(manager.install(preview.id, ['.']), { status: 422 });
      assert.deepEqual(await fs.readdir(manager.libraryDir), []);
      assert.match(await fs.readFile(secret, 'utf8'), /Keep me/);
      await manager.discardPreview(preview.id);
      await fs.unlink(link);
      if (chained) await fs.unlink(intermediate);
    }
  }
});

test('property: queued import and preview disposal have at most one successful install', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  for (let seed = 1; seed <= 24; seed++) {
    const next = random(seed);
    const source = await writeSkill(join(f.root, 'source'), `skill-${seed}`);
    const preview = await manager.preview('local', source);
    const actions = [true, true, false, true];
    for (let index = actions.length - 1; index > 0; index--) {
      const other = next(index + 1);
      [actions[index], actions[other]] = [actions[other], actions[index]];
    }
    const results = await Promise.allSettled(actions.map(install => install ? manager.install(preview.id, ['.']) : manager.discardPreview(preview.id)));
    const installed = results.filter((result, index) => actions[index] && result.status === 'fulfilled');
    assert.equal(installed.length, actions[0] ? 1 : 0, `seed=${seed}`);
    for (const result of results) if (result.status === 'rejected') assert.equal(result.reason.status, 404);
    assert.equal(manager.skills.length, installed.length);
    assert.equal(manager.previews.size, 0);
    if (installed.length) await manager.remove(manager.skills[0].id);
  }
});

test('property: portable groups retain every order and note across library IDs', async t => {
  const first = await fixture(t);
  const second = await fixture(t);
  const skills = [];
  for (const name of ['one', 'two', 'three']) {
    const source = await writeSkill(join(first.root, name), name);
    skills.push(await first.importSkill(source));
    await second.importSkill(source);
  }
  for (const [index, order] of permutations(skills).entries()) {
    const group = await first.app.manager.createGroup({ name: `Group ${index}`, instructions: 'Work in order.', steps: order.map(skill => ({ skillId: skill.id, note: `Use ${skill.slug}.` })) });
    const portable = first.app.manager.exportGroups(group.id);
    const [imported] = await second.app.manager.importGroups(portable);
    assert.deepEqual(second.app.manager.exportGroups(imported.id), portable);
    assert.ok(imported.steps.every(step => !skills.some(skill => skill.id === step.skillId)));
    const before = await fs.readFile(second.app.manager.stateFile, 'utf8');
    for (const invalid of [portable, { version: 1, groups: [{ name: 'Missing', steps: [{ skill: 'missing' }] }] }]) {
      await assert.rejects(second.app.manager.importGroups(invalid));
      assert.equal(await fs.readFile(second.app.manager.stateFile, 'utf8'), before);
    }
    for (const skill of order) await assert.rejects(first.app.manager.remove(skill.id), { status: 409 });
    await first.app.manager.removeGroup(group.id);
  }
});

test('property: failed metadata commits preserve files and memory for every mutation type', async t => {
  for (const operation of ['install', 'update', 'remove', 'createGroup', 'updateGroup', 'removeGroup', 'importGroups']) {
    await t.test(operation, async t => {
      const f = await fixture(t);
      const manager = f.app.manager;
      const source = await writeSkill(join(f.root, 'source'));
      const skill = await f.importSkill(source);
      const group = ['updateGroup', 'removeGroup'].includes(operation) ? await manager.createGroup({ name: 'Group', steps: [{ skillId: skill.id }] }) : null;
      const newSource = await writeSkill(join(f.root, 'new-source'), 'new-skill');
      const preview = await manager.preview('local', newSource);
      const before = await fs.readFile(manager.stateFile, 'utf8');
      const markdown = await fs.readFile(join(manager.centralPath(skill), 'SKILL.md'), 'utf8');
      const directory = await fs.readdir(manager.libraryDir);
      await writeSkill(source, 'changed', 'New description.');
      const actions = {
        install: () => manager.install(preview.id, ['.']),
        update: () => manager.update(skill.id),
        remove: () => manager.remove(skill.id),
        createGroup: () => manager.createGroup({ name: 'New group', steps: [] }),
        updateGroup: () => manager.updateGroup(group.id, { name: 'Changed group', steps: [] }),
        removeGroup: () => manager.removeGroup(group.id),
        importGroups: () => manager.importGroups({ version: 1, groups: [{ name: 'Imported', steps: [] }] }),
      };
      const rename = fs.rename.bind(fs);
      const mock = t.mock.method(fs, 'rename', async (from, to) => {
        if (to === manager.stateFile) throw Object.assign(new Error('Injected metadata failure'), { code: 'EACCES' });
        return rename(from, to);
      });
      try { await assert.rejects(actions[operation](), { code: 'EACCES' }); }
      finally { mock.mock.restore(); }
      assert.equal(await fs.readFile(manager.stateFile, 'utf8'), before);
      const state = JSON.parse(before);
      assert.deepEqual(manager.skills, state.skills);
      assert.deepEqual(manager.groups, state.groups);
      assert.deepEqual(await fs.readdir(manager.libraryDir), directory);
      assert.equal(await fs.readFile(join(manager.centralPath(skill), 'SKILL.md'), 'utf8'), markdown);
      assert.deepEqual(await fs.readdir(manager.tempDir), []);
      await manager.discardPreview(preview.id);
      await manager.createGroup({ name: 'Queue still works', steps: [] });
    });
  }
});

test('property: snapshots keep skill and group references from the same metadata revision', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const one = await f.importSkill(await writeSkill(join(f.root, 'one'), 'one'));
  const preview = await manager.preview('local', await writeSkill(join(f.root, 'two'), 'two'));
  let release;
  let reached;
  const blocked = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { reached = resolve; });
  const lstat = fs.lstat.bind(fs);
  let paused = false;
  const mock = t.mock.method(fs, 'lstat', async (path, ...args) => {
    if (!paused && path === join(manager.agent('codex').path, one.slug)) {
      paused = true;
      reached();
      await blocked;
    }
    return lstat(path, ...args);
  });
  const reading = manager.snapshot();
  try {
    await started;
    const [two] = await manager.install(preview.id, ['.']);
    await manager.createGroup({ name: 'Concurrent group', steps: [{ skillId: two.id }] });
  } finally {
    release();
    mock.mock.restore();
  }
  const snapshot = await reading;
  const ids = new Set(snapshot.skills.map(skill => skill.id));
  assert.ok(snapshot.groups.every(group => group.steps.every(step => ids.has(step.skillId))));
  assert.deepEqual(snapshot.groups, []);
  assert.equal((await manager.snapshot()).groups.length, 1);
});

test('property: internal source links become independent files and updates preserve deployment paths', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  for (let depth = 1; depth <= 4; depth++) {
    const source = await writeSkill(join(f.root, `source-${depth}`), `skill-${depth}`);
    const directory = join(source, ...Array(depth).fill('references'));
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(join(directory, 'data.txt'), 'Initial data.');
    await fs.symlink(relative(source, join(directory, 'data.txt')), join(source, 'link.txt'));
    const skill = await f.importSkill(source);
    await manager.deploy(skill.id, 'claude');
    const target = join(manager.agent('claude').path, skill.slug);
    assert.ok((await fs.lstat(join(manager.centralPath(skill), 'link.txt'))).isFile());
    let previous = 'Initial data.';
    for (const content of ['Second data.', 'Third data.']) {
      await fs.writeFile(join(directory, 'data.txt'), content);
      assert.equal(await fs.readFile(join(target, 'link.txt'), 'utf8'), previous);
      await manager.update(skill.id);
      assert.equal(await fs.readFile(join(target, 'link.txt'), 'utf8'), content);
      assert.equal(await fs.realpath(target), manager.centralPath(skill));
      previous = content;
    }
    await fs.rename(source, source + '-moved');
    await assert.rejects(manager.update(skill.id), { code: 'ENOENT' });
    assert.equal(await fs.readFile(join(target, 'link.txt'), 'utf8'), 'Third data.');
  }
});

test('property: single-skill operations preserve foreign files, directories and links', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const skill = await f.importSkill(await writeSkill(join(f.root, 'source')));
  const target = join(manager.agent('codex').path, skill.slug);
  const foreign = await writeSkill(join(f.root, 'foreign'), 'foreign', 'Keep me.');
  for (const kind of ['file', 'directory', 'link', 'broken-link']) {
    if (kind === 'file') await fs.writeFile(target, 'Keep me.');
    if (kind === 'directory') await writeSkill(target, 'foreign', 'Keep me.');
    if (kind === 'link') await fs.symlink(foreign, target);
    if (kind === 'broken-link') await fs.symlink(join(f.root, 'missing'), target);
    const before = await fs.lstat(target);
    for (const action of ['deploy', 'undeploy']) {
      await assert.rejects(manager[action](skill.id, 'codex'), { status: 409 }, `${kind}, ${action}`);
      assert.equal((await fs.lstat(target)).ino, before.ino);
    }
    assert.match(await fs.readFile(join(foreign, 'SKILL.md'), 'utf8'), /Keep me/);
    if (kind === 'file') assert.equal(await fs.readFile(target, 'utf8'), 'Keep me.');
    if (kind === 'directory') assert.match(await fs.readFile(join(target, 'SKILL.md'), 'utf8'), /Keep me/);
    await fs.rm(target, { recursive: true });
  }
});

test('property: legacy and current metadata retain group edits across restarts', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const skill = await f.importSkill(await writeSkill(join(f.root, 'source')));
  for (const legacy of [false, true]) {
    const state = { version: 1, skills: [skill], ...(legacy ? {} : { groups: [] }) };
    await fs.writeFile(manager.stateFile, JSON.stringify(state));
    const restarted = new SkillManager({ homeDir: f.homeDir, dataDir: f.dataDir, tempDir: join(f.root, 'scratch') });
    await restarted.init();
    try {
      assert.deepEqual(restarted.groups, []);
      const group = await restarted.createGroup({ name: 'Group', steps: [{ skillId: skill.id }] });
      for (let seed = 1; seed <= 12; seed++) {
        await restarted.updateGroup(group.id, { name: `Group ${seed}`, instructions: `Pass ${seed}.`, steps: [{ skillId: skill.id, note: `Step ${seed}.` }] });
        const portable = restarted.exportGroups();
        const reader = new SkillManager({ homeDir: f.homeDir, dataDir: f.dataDir });
        await reader.init();
        try { assert.deepEqual(reader.exportGroups(), portable); }
        finally { await reader.close(); }
      }
      assert.deepEqual(await fs.readdir(restarted.tempDir), []);
    } finally { await restarted.close(); }
  }
});

test('property: HTTP input and asset boundaries reject each invalid input family', async t => {
  const f = await fixture(t);
  for (const value of [null, [], true, 1, 'text', '{broken']) {
    const response = await fetch(f.base + '/api/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof value === 'string' && value === '{broken' ? value : JSON.stringify(value) });
    assert.equal(response.status, 400);
    await response.json();
  }
  for (const origin of ['https://attacker.example', 'null', 'http://localhost:1', 'http://127.0.0.1']) {
    assert.equal((await f.request('/api/state', 'GET', undefined, { Origin: origin })).status, 403);
  }
  for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) {
    assert.equal((await f.request('/api/preview', 'POST', {}, { 'Content-Type': type })).status, 415);
  }
  for (const path of ['/src/manager.js', '/package.json', '/assets/%2e%2e%2fsrc%2fserver.js', '/assets/file.json', '/assets/sub/file.js']) {
    assert.equal((await f.request(path)).status, 404);
  }
  const response = await fetch(f.base + '/api/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference: 'x'.repeat(64 * 1024) }) });
  assert.equal(response.status, 413);
  await response.json();
});

test('property: invalid Git URLs never reach clone and page nonces never repeat in the sample', async t => {
  const f = await fixture(t);
  let clones = 0;
  t.mock.method(f.app.manager, 'clone', () => { clones++; throw new Error('Unexpected clone'); });
  const references = ['file:///etc/passwd', 'ssh://example.com/repo', 'git://example.com/repo', 'http://example.com/repo'];
  for (const credentials of ['token@', 'user:password@']) references.push(`https://${credentials}example.com/repo`);
  for (const suffix of ['?token=secret', '#branch']) references.push(`https://example.com/repo${suffix}`);
  for (const reference of references) assert.equal((await f.request('/api/preview', 'POST', { kind: 'git', reference })).status, 400);
  assert.equal(clones, 0);
  const nonces = new Set();
  for (let index = 0; index < 16; index++) {
    const response = await fetch(f.base + '/');
    const html = await response.text();
    const nonce = html.match(/name="openui-style-nonce" content="([^"]+)"/)?.[1];
    assert.ok(nonce);
    assert.ok(response.headers.get('content-security-policy').includes(`'nonce-${nonce}'`));
    assert.ok(!nonces.has(nonce));
    nonces.add(nonce);
  }
});

test('counterexample: rollback can leave a new link if the rollback itself fails', async t => {
  const f = await fixture(t);
  const manager = f.app.manager;
  const skills = [];
  for (const name of ['one', 'two']) skills.push(await f.importSkill(await writeSkill(join(f.root, name), name)));
  const group = await manager.createGroup({ name: 'Group', steps: skills.map(skill => ({ skillId: skill.id })) });
  const symlink = fs.symlink.bind(fs);
  let calls = 0;
  const creation = t.mock.method(fs, 'symlink', async (...args) => {
    if (++calls === 2) throw Object.assign(new Error('Create failed'), { code: 'EACCES' });
    return symlink(...args);
  });
  const rollback = t.mock.method(fs, 'unlink', async () => { throw Object.assign(new Error('Rollback failed'), { code: 'EACCES' }); });
  try { await assert.rejects(manager.deployGroup(group.id, 'codex'), /Rollback failed/); }
  finally { creation.mock.restore(); rollback.mock.restore(); }
  assert.equal(await fs.realpath(join(manager.agent('codex').path, 'one')), manager.centralPath(skills[0]));
  await assert.rejects(fs.lstat(join(manager.agent('codex').path, 'two')), { code: 'ENOENT' });
});

test('counterexample: valid groups can produce an export above the HTTP import limit', async t => {
  const f = await fixture(t);
  for (let index = 0; index < 7; index++) {
    assert.equal((await f.request('/api/groups', 'POST', { name: `Group ${index}`, instructions: 'x'.repeat(10000), steps: [] })).status, 201);
  }
  const portable = (await f.request('/api/groups/export')).data;
  assert.ok(Buffer.byteLength(JSON.stringify(portable)) > 64 * 1024);
  const target = await fixture(t);
  assert.equal((await target.request('/api/groups/import', 'POST', portable)).status, 413);
  assert.deepEqual(target.app.manager.groups, []);
});

test('counterexample: startup accepts duplicate IDs and dangling group references in edited metadata', async t => {
  const f = await fixture(t);
  const skill = await f.importSkill(await writeSkill(join(f.root, 'source')));
  const state = { version: 1, skills: [skill, skill], groups: [{ id: 'group', name: 'Broken', steps: [{ skillId: 'missing' }] }] };
  await fs.writeFile(f.app.manager.stateFile, JSON.stringify(state));
  const restarted = new SkillManager({ homeDir: f.homeDir, dataDir: f.dataDir });
  await restarted.init();
  try {
    assert.equal(restarted.skills.length, 2);
    assert.throws(() => restarted.exportGroups(), { status: 404 });
  } finally { await restarted.close(); }
});
