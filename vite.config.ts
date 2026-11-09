import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

const analyze = process.env.ANALYZE === '1';

export default defineConfig({
  plugins: [
    react(),
    ...(analyze
      ? [
          visualizer({
            filename: path.resolve(
              __dirname,
              '../nogira-testing/performance/ngb097-wiki-open/ph0-stats.html'
            ),
            gzipSize: true,
            brotliSize: true,
            template: 'treemap',
          }),
          visualizer({
            filename: path.resolve(
              __dirname,
              '../nogira-testing/performance/ngb097-wiki-open/ph0-rollup-raw.json'
            ),
            gzipSize: true,
            template: 'raw-data',
          }),
        ]
      : []),
  ],
  server: {
    port: 3001,
  },
  build: {
    outDir: 'dist',
    // NG-749-P2 — do not preload the WikiBlockEditor async chunk with the wiki route.
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter((dep) => !/WikiBlockEditor/i.test(dep));
      },
    },
  },
});




