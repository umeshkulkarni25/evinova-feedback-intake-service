import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function parsePort(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer from 1 to 65535, got "${raw}"`);
  }
  return port;
}

// Ports come from the repo-root .env (shell variables win). Defaults: web 5173, api 3000.
// Only used here in Node, so nothing is exposed to browser code.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('../..', import.meta.url)), '');
  const webPort = parsePort('WEB_PORT', env.WEB_PORT, 5173);
  const apiPort = parsePort('API_PORT', env.API_PORT, 3000);
  return {
    plugins: [react()],
    // The contract is built to CommonJS, so tell Vite to convert it for the browser.
    optimizeDeps: { include: ['@feedback/contract'] },
    build: { commonjsOptions: { include: [/packages\/contract/, /node_modules/] } },
    // strictPort: fail on a clash rather than drift, since the API's CORS/docs assume fixed ports.
    server: { port: webPort, strictPort: true, proxy: { '/feedback': `http://localhost:${apiPort}` } },
  };
});
