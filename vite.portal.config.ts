import { rename } from 'node:fs/promises';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/portal-assets/',
  publicDir: false,
  plugins: [
    react(),
    {
      name: 'portal-document-template',
      async writeBundle(output) {
        if (!output.dir) throw new Error('Portal output directory is required');
        // The staff static server rewrites clean HTML URLs to its SPA. Core reads this
        // exact private template path and serves the decorated document on the portal host.
        await rename(join(output.dir, 'portal.html'), join(output.dir, 'shell.txt'));
      },
    },
  ],
  build: {
    outDir: 'dist/portal-assets',
    emptyOutDir: true,
    rollupOptions: { input: 'portal.html' },
  },
});
