import { defineConfig } from 'vite';
export default defineConfig({ server: { port: 8795, strictPort: true, host: '127.0.0.1' }, build: { target: 'es2022', chunkSizeWarningLimit: 3500 } });
