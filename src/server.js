import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError, SkillManager } from './manager.js';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const ASSET_PATH = /^\/assets\/[\w.-]+\.(js|css|woff2?|ttf|svg|png)$/;
const ASSET_TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.png': 'image/png' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

function text(value, name, max = 4096) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\0')) {
    throw new AppError(`${name}格式不正确。`);
  }
  return value.trim();
}

async function body(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new AppError('请求必须使用 application/json。', 415);
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 64 * 1024) throw new AppError('请求内容过大。', 413);
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error();
    return parsed;
  } catch { throw new AppError('请求必须包含有效的 JSON 对象。'); }
}

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(value));
}

export async function createApp(options) {
  const manager = new SkillManager(options);
  await manager.init();
  const server = createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', CSP);
    try {
      const port = server.address().port;
      const host = request.headers.host;
      if (![ `localhost:${port}`, `127.0.0.1:${port}` ].includes(host)) throw new AppError('仅允许通过 localhost 访问。', 403);
      if (request.headers.origin && request.headers.origin !== `http://${host}`) throw new AppError('拒绝跨站请求。', 403);
      const url = new URL(request.url, `http://${host}`);
      const path = url.pathname;
      const method = request.method;
      if (method === 'GET' && (path === '/' || ASSET_PATH.test(path))) {
        if (path === '/') {
          const nonce = randomBytes(18).toString('base64');
          const html = await readFile(`${DIST}index.html`, 'utf8');
          // OpenUI uses this nonce for its component and theme style tags.
          response.setHeader('Content-Security-Policy', CSP.replace("style-src 'self'", `style-src 'self' 'nonce-${nonce}'`));
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          response.end(html.replace('__STYLE_NONCE__', nonce));
        } else {
          const asset = await readFile(`${DIST}${path.slice(1)}`);
          response.writeHead(200, { 'Content-Type': ASSET_TYPES[extname(path)], 'Cache-Control': 'public, max-age=31536000, immutable' });
          response.end(asset);
        }
        return;
      }
      if (path === '/api/state' && method === 'GET') {
        json(response, 200, await manager.snapshot());
        return;
      }
      if (path === '/api/groups/export' && method === 'GET') {
        json(response, 200, manager.exportGroups());
        return;
      }
      const groupRoute = path.match(/^\/api\/groups\/([^/]+)(?:\/(deploy|undeploy|export))?$/);
      if (groupRoute && method === 'GET' && groupRoute[2] === 'export') {
        json(response, 200, manager.exportGroups(groupRoute[1]));
        return;
      }
      const agentDoc = path.match(/^\/api\/agents\/([^/]+)\/document$/);
      if (agentDoc && method === 'GET') {
        json(response, 200, await manager.agentDocument(agentDoc[1], text(url.searchParams.get('path'), '技能路径')));
        return;
      }
      const skillRoute = path.match(/^\/api\/skills\/([^/]+)(?:\/(document|deploy|undeploy|update))?$/);
      if (skillRoute && method === 'GET' && skillRoute[2] === 'document') {
        json(response, 200, await manager.skillDocument(skillRoute[1]));
        return;
      }
      if (!['POST', 'PUT', 'DELETE'].includes(method)) throw new AppError('找不到这个接口。', 404);
      const input = await body(request);
      if (path === '/api/groups' && method === 'POST') {
        json(response, 201, await manager.createGroup(input));
        return;
      }
      if (path === '/api/groups/import' && method === 'POST') {
        json(response, 201, await manager.importGroups(input));
        return;
      }
      if (groupRoute) {
        const [, id, action] = groupRoute;
        if (method === 'PUT' && !action) json(response, 200, await manager.updateGroup(id, input));
        else if (method === 'DELETE' && !action) {
          await manager.removeGroup(id);
          json(response, 200, { ok: true });
        } else if (method === 'POST' && ['deploy', 'undeploy'].includes(action)) {
          json(response, 200, await manager.deployGroup(id, text(input.agentId, 'Agent', 100), action === 'undeploy'));
        } else throw new AppError('找不到这个接口。', 404);
        return;
      }
      if (path === '/api/preview' && method === 'POST') {
        json(response, 200, await manager.preview(text(input.kind, '来源类型', 10), text(input.reference, '来源地址')));
        return;
      }
      if (path === '/api/install' && method === 'POST') {
        if (!Array.isArray(input.paths) || !input.paths.length || input.paths.length > 100) throw new AppError('请选择 1 至 100 个技能。');
        const paths = input.paths.map(path => text(path, '技能路径'));
        json(response, 201, await manager.install(text(input.previewId, '预览编号', 100), paths));
        return;
      }
      const previewRoute = path.match(/^\/api\/previews\/([^/]+)$/);
      if (previewRoute && method === 'DELETE') {
        await manager.discardPreview(previewRoute[1]);
        json(response, 200, { ok: true });
        return;
      }
      if (skillRoute) {
        const [, id, action] = skillRoute;
        if (method === 'DELETE' && !action) await manager.remove(id);
        else if (method === 'POST' && action === 'deploy') await manager.deploy(id, text(input.agentId, 'Agent', 100));
        else if (method === 'POST' && action === 'undeploy') await manager.undeploy(id, text(input.agentId, 'Agent', 100));
        else if (method === 'POST' && action === 'update') await manager.update(id);
        else throw new AppError('找不到这个接口。', 404);
        json(response, 200, { ok: true });
        return;
      }
      throw new AppError('找不到这个接口。', 404);
    } catch (error) {
      const status = error.status || (error.code === 'ENOENT' ? 404 : error.code === 'EACCES' ? 403 : 500);
      if (status === 500) console.error(error);
      json(response, status, { error: error.message || '操作失败，请重试。' });
    }
  });
  server.requestTimeout = 150_000;
  return {
    server,
    manager,
    listen(port = 8765) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => {
          server.off('error', reject);
          resolve(`http://localhost:${server.address().port}`);
        });
      });
    },
    async close() {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      await manager.close();
    },
  };
}
