import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createApp } from './server.js';

const args = process.argv.slice(2);
let port = 8765;
let dataDir = join(homedir(), '.skills-manager-web');
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: npm start -- [--port 8765] [--data-dir /path/to/library]');
    process.exit(0);
  }
  if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]);
  else if (args[i] === '--data-dir' && args[i + 1]) dataDir = resolve(args[++i]);
  else throw new Error(`Unknown option: ${args[i]}`);
}
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Port must be between 1 and 65535');

const tempDir = process.env.TMPDIR ? join(process.env.TMPDIR, 'skills-manager-web') : join(dataDir, 'tmp');
const app = await createApp({ dataDir, homeDir: homedir(), tempDir });
try {
  const url = await app.listen(port);
  console.log(`Skills Manager Web: ${url}\nLibrary: ${dataDir}\nPress Ctrl+C to stop.`);
} catch (error) {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Choose another with --port.` : error.message);
  process.exitCode = 1;
}
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  await app.close();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
