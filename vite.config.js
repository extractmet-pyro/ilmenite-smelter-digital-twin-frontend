import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: "es2020",
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: { output: { manualChunks: { three: ["three"], echarts: ["echarts"] } } },
  },
  server: { port: 5173 },
  test: { environment: "jsdom", include: ["tests/unit/**/*.test.js"] },
});
