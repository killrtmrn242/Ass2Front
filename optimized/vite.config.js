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
    rolldownOptions: {
      output: {
        // OPT #8: long-term-cacheable vendor chunks. React changes rarely, the charting
        // stack (recharts + d3 + redux toolkit) is only needed by lazily loaded views.
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/, priority: 20 },
            {
              name: 'charts',
              test: /node_modules[\\/](recharts|victory-vendor|d3-[^\\/]+|@reduxjs|react-redux|redux|redux-thunk|immer|reselect|es-toolkit|decimal\.js-light|eventemitter3|internmap|tiny-invariant|use-sync-external-store|clsx)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
}));
