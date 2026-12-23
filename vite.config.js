import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: "dist",
    sourcemap: false,
    // 본편(index.html)과 아르카디아의 딸 첫 1년(daughter.html)을 함께 만든다
    rollupOptions: { input: { main: "index.html", daughter: "daughter.html" } },
  },
});
