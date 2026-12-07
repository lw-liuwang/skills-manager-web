import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const SKIP = new Set(['.git', 'node_modules', '.cache']);
const AGENTS = [
  ['codex', 'Codex', '.codex/skills', 'CX'],
  ['claude', 'Claude Code', '.claude/skills', 'CL'],
  ['shared', '共享技能', '.agents/skills', 'AG'],
  ['gemini', 'Gemini CLI', '.gemini/skills', 'GE'],
  ['cursor', 'Cursor', '.cursor/skills', 'CU'],
  ['opencode', 'OpenCode', '.config/opencode/skills', 'OC'],
];

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

async function stat(path) {
  try { return await fs.lstat(path); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

function inside(root, path) {
  const rel = relative(root, path);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`));
}

function scalar(value) {
  if (value.startsWith('"') && value.endsWith('"')) {
    try { return JSON.parse(value); } catch { return value.slice(1, -1); }
  }
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replaceAll("''", "'");
  return value;
}

export function parseSkill(markdown, fallback) {
  const header = markdown.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  const fields = {};
  const lines = header?.split(/\r?\n/) || [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(name|description):\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (/^[>|][-+]?\s*$/.test(value)) {
      const block = [];
      while (i + 1 < lines.length && /^(\s|$)/.test(lines[i + 1])) block.push(lines[++i].trim());
      value = block.join(value[0] === '>' ? ' ' : '\n').trim();
    } else value = scalar(value);
    fields[match[1]] = value;
  }
  return {
    name: fields.name || markdown.match(/^#\s+(.+)$/m)?.[1] || fallback,
    description: fields.description || '',
  };
}

async function document(path) {
  const info = await fs.stat(path);
  if (!info.isFile() || info.size > 1024 * 1024) throw new AppError('SKILL.md 必须是小于 1 MB 的文件。');
  return fs.readFile(path, 'utf8');
}

async function scan(root, depth = 0, ancestors = new Set()) {
  if (depth > 5 || !(await stat(root))) return [];
  let canonical;
  try { canonical = await fs.realpath(root); }
  catch (error) { if (error.code === 'ENOENT' || error.code === 'ELOOP') return []; throw error; }
  if (ancestors.has(canonical)) return [];
  const nextAncestors = new Set([...ancestors, canonical]);
  if ((await stat(join(root, 'SKILL.md')))?.isFile()) {
    const markdown = await document(join(root, 'SKILL.md'));
    return [{ path: root, ...parseSkill(markdown, basename(root)) }];
  }
  const result = [];
  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || (!entry.isDirectory() && !entry.isSymbolicLink())) continue;
    try { result.push(...await scan(join(root, entry.name), depth + 1, nextAncestors)); }
    catch (error) {
      if (!['ENOENT', 'ENOTDIR', 'ELOOP'].includes(error.code)) throw error;
    }
  }
  return result;
}

function slugFor(skill) {
  const input = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(skill.name) ? skill.name : basename(skill.path);
  return input.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/^[.-]+/, '').slice(0, 100) || 'skill';
}

function gitUrl(reference) {
  if (/^[\w.-]+\/[\w.-]+$/.test(reference)) reference = `https://github.com/${reference}.git`;
  let url;
  try { url = new URL(reference); } catch { throw new AppError('请输入 HTTPS Git 仓库地址或 owner/repo。'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new AppError('仅支持不含凭据的 HTTPS Git 仓库地址。');
  }
  if (url.hostname === 'github.com' && url.pathname.split('/').filter(Boolean).length !== 2) {
    throw new AppError('请输入 GitHub 仓库主页地址；下一步可以选择仓库内的技能。');
  }
  return url.href;
}

export class SkillManager {
  constructor({ dataDir, homeDir, tempDir = join(dataDir, 'tmp') }) {
    this.dataDir = resolve(dataDir);
    this.homeDir = resolve(homeDir);
    this.libraryDir = join(this.dataDir, 'skills');
    this.tempDir = resolve(tempDir);
    this.stateFile = join(this.dataDir, 'library.json');
    this.skills = [];
    this.previews = new Map();
    this.queue = Promise.resolve();
    this.agents = AGENTS.map(([id, name, path, icon]) => ({ id, name, path: join(this.homeDir, path), icon }));
  }

  async init() {
    await fs.mkdir(this.libraryDir, { recursive: true });
    await fs.mkdir(this.tempDir, { recursive: true });
    if (await stat(this.stateFile)) {
      const state = JSON.parse(await fs.readFile(this.stateFile, 'utf8'));
      if (state.version !== 1 || !Array.isArray(state.skills)) throw new Error('Unsupported library metadata');
      this.skills = state.skills;
    }
  }

  mutate(action) {
    const result = this.queue.then(action);
    this.queue = result.catch(() => {});
    return result;
  }

  async save(skills) {
    const temporary = `${this.stateFile}.${randomUUID()}`;
    try {
      await fs.writeFile(temporary, JSON.stringify({ version: 1, skills }, null, 2) + '\n', { mode: 0o600 });
      await fs.rename(temporary, this.stateFile);
      this.skills = skills;
    } finally { await fs.rm(temporary, { force: true }); }
  }

  skill(id) {
    const skill = this.skills.find(item => item.id === id);
    if (!skill) throw new AppError('找不到这个技能，请刷新列表。', 404);
    return skill;
  }

  agent(id) {
    const agent = this.agents.find(item => item.id === id);
    if (!agent) throw new AppError('未知 Agent。', 404);
    return agent;
  }

  centralPath(skill) { return join(this.libraryDir, skill.id); }

  async ownsLink(path, skill) {
    if (!(await stat(path))?.isSymbolicLink()) return false;
    return resolve(dirname(path), await fs.readlink(path)) === this.centralPath(skill);
  }

  async snapshot() {
    const agents = [];
    for (const agent of this.agents) {
      const found = await scan(agent.path);
      const skills = [];
      for (const item of found) {
        let canonical = null;
        try { canonical = await fs.realpath(item.path); } catch { /* A link may disappear during a scan. */ }
        const managed = this.skills.find(skill => this.centralPath(skill) === canonical);
        skills.push({ ...item, relativePath: relative(agent.path, item.path), managedId: managed?.id || null });
      }
      agents.push({ ...agent, detected: !!(await stat(agent.path)), skills });
    }
    const skills = [];
    for (const skill of this.skills) {
      const deployments = [];
      for (const agent of agents) {
        if (await this.ownsLink(join(agent.path, skill.slug), skill)) deployments.push(agent.id);
      }
      skills.push({ ...skill, deployments, path: this.centralPath(skill) });
    }
    return { skills, agents, dataDir: this.dataDir };
  }

  async skillDocument(id) {
    const skill = this.skill(id);
    return { ...skill, markdown: await document(join(this.centralPath(skill), 'SKILL.md')) };
  }

  async agentDocument(agentId, relativePath) {
    const agent = this.agent(agentId);
    const found = await scan(agent.path);
    const skill = found.find(item => relative(agent.path, item.path) === relativePath);
    if (!skill) throw new AppError('找不到这个 Agent 技能。', 404);
    return { ...skill, markdown: await document(join(skill.path, 'SKILL.md')) };
  }

  async clone(url) {
    const directory = await fs.mkdtemp(join(this.tempDir, 'git-'));
    try {
      await exec('git', ['clone', '--depth', '1', '--no-tags', '--', url, join(directory, 'repo')], {
        timeout: 120_000,
        maxBuffer: 1024 * 1024,
        env: { ...process.env, TMPDIR: this.tempDir, GIT_TERMINAL_PROMPT: '0' },
      });
      return { directory, root: join(directory, 'repo') };
    } catch (error) {
      await fs.rm(directory, { recursive: true, force: true });
      throw new AppError(`Git 仓库下载失败：${error.killed ? '请求超时' : (error.stderr || error.message).trim()}`, 422);
    }
  }

  async preview(kind, reference) {
    let root;
    let directory = null;
    let source;
    if (kind === 'local') {
      root = reference.startsWith('~/') ? join(this.homeDir, reference.slice(2)) : resolve(reference);
      if (!(await stat(root))) throw new AppError('这个本地目录不存在。', 404);
      if (!(await fs.stat(root)).isDirectory()) throw new AppError('请选择包含 SKILL.md 的目录。');
      source = { kind, path: root };
    } else if (kind === 'git') {
      source = { kind, url: gitUrl(reference) };
      ({ root, directory } = await this.clone(source.url));
    } else throw new AppError('未知来源类型。');
    try {
      const found = await scan(root);
      if (!found.length) throw new AppError('目录中没有找到 SKILL.md（最多扫描 5 层子目录）。', 422);
      const id = randomUUID();
      const skills = found.map(item => ({ ...item, relativePath: relative(root, item.path) || '.' }));
      this.previews.set(id, { root, directory, source, skills });
      return { id, skills: skills.map(({ path, ...item }) => item) };
    } catch (error) {
      if (directory) await fs.rm(directory, { recursive: true, force: true });
      throw error;
    }
  }

  discardPreview(id) {
    return this.mutate(() => this.#discardPreview(id));
  }

  async #discardPreview(id) {
    const preview = this.previews.get(id);
    if (!preview) return;
    if (preview.directory) await fs.rm(preview.directory, { recursive: true, force: true });
    this.previews.delete(id);
  }

  async stage(source) {
    const canonical = await fs.realpath(source);
    const markdown = await document(join(canonical, 'SKILL.md'));
    const staging = await fs.mkdtemp(join(this.tempDir, 'import-'));
    const path = join(staging, 'skill');
    try {
      await fs.cp(canonical, path, {
        recursive: true,
        dereference: true,
        filter: async entry => {
          if (SKIP.has(basename(entry))) return false;
          if (!inside(canonical, await fs.realpath(entry))) throw new AppError('技能包含指向目录外的链接，未导入。', 422);
          return true;
        },
      });
      return { staging, path, ...parseSkill(markdown, basename(source)) };
    } catch (error) {
      await fs.rm(staging, { recursive: true, force: true });
      throw error;
    }
  }

  install(previewId, selected) {
    return this.mutate(async () => {
      const preview = this.previews.get(previewId);
      if (!preview) throw new AppError('预览已失效，请重新选择来源。', 404);
      const chosen = [...new Set(selected)].map(path => {
        const item = preview.skills.find(skill => skill.relativePath === path);
        if (!item) throw new AppError('选择的技能不在预览结果中。');
        return item;
      });
      const staged = [];
      const imported = [];
      try {
        const slugs = new Set(this.skills.map(skill => skill.slug));
        for (const item of chosen) {
          const copy = await this.stage(item.path);
          staged.push(copy);
          const slug = slugFor({ ...copy, path: item.path });
          if (slugs.has(slug)) throw new AppError(`技能 ${slug} 已存在；请在技能详情中更新来源。`, 409);
          slugs.add(slug);
          const now = new Date().toISOString();
          const source = preview.source.kind === 'local'
            ? { kind: 'local', path: item.path }
            : { ...preview.source, relativePath: item.relativePath };
          const skill = { id: randomUUID(), slug, name: copy.name, description: copy.description, source, installedAt: now, updatedAt: now };
          await fs.rename(copy.path, this.centralPath(skill));
          imported.push(skill);
        }
        await this.save([...this.skills, ...imported]);
      } catch (error) {
        for (const skill of imported) await fs.rm(this.centralPath(skill), { recursive: true, force: true });
        throw error;
      } finally {
        for (const copy of staged) await fs.rm(copy.staging, { recursive: true, force: true });
      }
      await this.#discardPreview(previewId);
      return imported;
    });
  }

  deploy(id, agentId) {
    return this.mutate(async () => {
      const skill = this.skill(id);
      const agent = this.agent(agentId);
      const target = join(agent.path, skill.slug);
      if (await this.ownsLink(target, skill)) return;
      if (await stat(target)) throw new AppError(`${agent.name} 中已存在 ${skill.slug}，未覆盖。`, 409);
      await fs.mkdir(agent.path, { recursive: true });
      await fs.symlink(this.centralPath(skill), target, 'dir');
    });
  }

  undeploy(id, agentId) {
    return this.mutate(async () => {
      const skill = this.skill(id);
      const agent = this.agent(agentId);
      const target = join(agent.path, skill.slug);
      if (!(await stat(target))) return;
      if (!await this.ownsLink(target, skill)) throw new AppError('这个目录不属于本项目，未移除。', 409);
      await fs.unlink(target);
    });
  }

  remove(id) {
    return this.mutate(async () => {
      const skill = this.skill(id);
      for (const agent of this.agents) {
        if (await this.ownsLink(join(agent.path, skill.slug), skill)) throw new AppError('请先从所有 Agent 移除部署，再删除技能。', 409);
      }
      const backup = join(this.tempDir, `remove-${randomUUID()}`);
      await fs.rename(this.centralPath(skill), backup);
      try { await this.save(this.skills.filter(item => item.id !== id)); }
      catch (error) { await fs.rename(backup, this.centralPath(skill)); throw error; }
      await fs.rm(backup, { recursive: true, force: true });
    });
  }

  update(id) {
    return this.mutate(async () => {
      const skill = this.skill(id);
      let clone = null;
      let copy;
      const backup = join(this.tempDir, `backup-${randomUUID()}`);
      try {
        let sourcePath = skill.source.path;
        if (skill.source.kind === 'git') {
          clone = await this.clone(skill.source.url);
          sourcePath = resolve(clone.root, skill.source.relativePath);
        }
        copy = await this.stage(sourcePath);
        await fs.rename(this.centralPath(skill), backup);
        try {
          await fs.rename(copy.path, this.centralPath(skill));
          await this.save(this.skills.map(item => item.id === id ? { ...item, name: copy.name, description: copy.description, updatedAt: new Date().toISOString() } : item));
        } catch (error) {
          await fs.rm(this.centralPath(skill), { recursive: true, force: true });
          await fs.rename(backup, this.centralPath(skill));
          throw error;
        }
        await fs.rm(backup, { recursive: true, force: true });
      } finally {
        if (copy) await fs.rm(copy.staging, { recursive: true, force: true });
        if (clone) await fs.rm(clone.directory, { recursive: true, force: true });
      }
    });
  }

  async close() {
    await this.queue;
    for (const id of this.previews.keys()) await this.#discardPreview(id);
  }
}
