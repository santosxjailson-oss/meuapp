import { defineConfig } from 'vite';

// Porta fixa: os dados ficam no localStorage de cada endereço.
const server = { port: 8765, strictPort: true };

export default defineConfig({
  root: 'vireo-assistente',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true },
  server,
  preview: server,
});
