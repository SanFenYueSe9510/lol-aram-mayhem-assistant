import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// This file lives at <root>/src/services/paths.js
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');

let electronApp = null;

function isElectronRuntime() {
  return Boolean(process.versions && process.versions.electron);
}

async function resolveElectronApp() {
  if (electronApp || !isElectronRuntime()) {
    return electronApp;
  }
  try {
    const mod = await import('electron');
    electronApp = mod.app || null;
  } catch {
    electronApp = null;
  }
  return electronApp;
}

/**
 * Root path of the running application.
 * - Under electron (packaged or dev) this defers to app.getAppPath() so assets
 *   resolve correctly even when packaged inside an ASAR archive.
 * - Otherwise (plain `node src/server.js`) it points at the source root.
 */
export async function getAppRoot() {
  const app = await resolveElectronApp();
  if (app && app.getAppPath) {
    return app.getAppPath();
  }
  return SOURCE_ROOT;
}

/**
 * Writable data directory.
 * - Packaged electron builds must NOT write into the ASAR/install folder, so we
 *   use the userData directory (app.getPath('userData')) instead of cwd.
 * - Dev / plain node fall back to <projectRoot>/data as before.
 */
export async function getDataRoot() {
  const app = await resolveElectronApp();
  const packaged = Boolean(app && app.isPackaged);

  if (packaged && app && app.getPath) {
    return path.join(app.getPath('userData'), 'hex-mayhem');
  }
  return path.join(SOURCE_ROOT, 'data');
}
