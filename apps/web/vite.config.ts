import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The contract is built to CommonJS, so tell Vite to convert it for the browser.
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ['@feedback/contract'] },
  build: { commonjsOptions: { include: [/packages\/contract/, /node_modules/] } },
  server: { proxy: { '/feedback': 'http://localhost:3000' } },
});
