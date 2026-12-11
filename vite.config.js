import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5173, host: true },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 6000,
    sourcemap: false,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('plotly') ? 'plotly' : id.includes('node_modules/three') ? 'three' : undefined) } },
  },
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
});
