import { defineConfig } from "vite";
import path from "node:path";

export default defineConfig(({ mode }) => ({
  build: {
    sourcemap: mode !== 'production', // Disable source maps in production
    emptyOutDir: true, // Clean the output directory before building.
    lib: {
      entry: path.resolve(__dirname, "src/main.ts"),
      name: "Ebook",
      formats: ["es"],
      fileName: () => "index.js",
    },
  },
}));
