import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Which release and commit this build is, so the start screen and the pause menu can say which version is live.
// Cloudflare Workers Builds sets WORKERS_CI_COMMIT_SHA; elsewhere git is asked, and a copy without git says "local".
const commit = (process.env.WORKERS_CI_COMMIT_SHA ?? (() => { try { return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })()).slice(0, 7) || 'local';
const release: string = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version; // bumped by hand with each change worth noticing
export default defineConfig({
  // The shared engine is plain ES modules: served as they are, so every import shares one copy of each module.
  optimizeDeps: { exclude: ['@thebooleanjulian/world'] },
  plugins: [{ name: 'version', transformIndexHtml: html => html.replace('%VERSION%', `v${release} (${commit})`) }],
  server: { port: 8795, strictPort: true, host: '127.0.0.1', proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true, changeOrigin: false } } }, build: { target: 'es2022', chunkSizeWarningLimit: 3500 },
  define: { __BUILD__: JSON.stringify({ release, commit, time: new Date().toISOString() }) },
});
