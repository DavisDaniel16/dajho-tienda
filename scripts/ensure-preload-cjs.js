// Ensures dist-electron/preload/package.json exists with type:commonjs
// so the preload script works correctly as CommonJS in Electron
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const preloadDir = path.resolve(__dirname, '../dist-electron/preload');
const pkgPath = path.join(preloadDir, 'package.json');

if (!fs.existsSync(preloadDir)) {
  fs.mkdirSync(preloadDir, { recursive: true });
}

fs.writeFileSync(pkgPath, JSON.stringify({ type: 'commonjs' }, null, 2), 'utf8');
console.log('✓ dist-electron/preload/package.json created (commonjs)');
