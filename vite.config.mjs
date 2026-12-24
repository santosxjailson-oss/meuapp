import { cpSync } from 'node:fs';
import { defineConfig } from 'vite';

// Porta fixa: os dados ficam no localStorage de cada endereço.
const server = { port: 8765, strictPort: true };

export default defineConfig({
  root: 'vireo-assistente',
  base: './',
  plugins: [{ name: 'copia-pwa', apply: 'build', closeBundle: () => { for (const f of ['pwa', 'sw.js']) cpSync('vireo-assistente/' + f, 'dist/' + f, { recursive: true }); } }],
  build: { outDir: '../dist', emptyOutDir: true },
  server,
  preview: server,
});
