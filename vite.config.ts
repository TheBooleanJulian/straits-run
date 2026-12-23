import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// Which commit this build is, so the start screen and the pause menu can say which version is live.
// Cloudflare Workers Builds sets WORKERS_CI_COMMIT_SHA; elsewhere git is asked, and a copy without git says "local".
const commit = (process.env.WORKERS_CI_COMMIT_SHA ?? (() => { try { return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })()).slice(0, 7) || 'local';
export default defineConfig({
  server: { port: 8795, strictPort: true, host: '127.0.0.1' }, build: { target: 'es2022', chunkSizeWarningLimit: 3500 },
  define: { __BUILD__: JSON.stringify({ commit, time: new Date().toISOString() }) },
});
