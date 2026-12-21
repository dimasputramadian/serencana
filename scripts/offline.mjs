import { build } from "vite";
import path from "node:path";
await build({
  configFile: false,
  envDir: false,
  publicDir: false,
  resolve: { alias: { "@": path.resolve("src") } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "public/offline",
    emptyOutDir: false,
    lib: {
      entry: path.resolve("src/features/sync/offline.tsx"),
      name: "Offline",
      formats: ["iife"],
      fileName: () => "workspace.js",
    },
  },
});
