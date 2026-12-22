import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

// `npm run build:profiling` swaps react-dom/client for the profiling build so that
// <Profiler> callbacks keep working in a minified production bundle.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode !== 'profiling' &&
      visualizer({ filename: 'stats/bundle-treemap.html', template: 'treemap', gzipSize: true, brotliSize: true }),
    mode !== 'profiling' && visualizer({ filename: 'stats/bundle-stats.json', template: 'raw-data', gzipSize: true }),
  ].filter(Boolean),
  resolve: {
    alias: mode === 'profiling' ? [{ find: /^react-dom\/client$/, replacement: 'react-dom/profiling' }] : [],
  },
  build: {
    chunkSizeWarningLimit: 4000,
  },
}));
