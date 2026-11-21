import { build } from "vite";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { privateEntryPaths } from "../src/lib/private-routes.js";

await build({
  configFile: false,
  publicDir: false,
  build: {
    outDir: "dist",
    emptyOutDir: false,
    target: "es2022",
    lib: {
      entry: resolve("cloudflare/worker.js"),
      formats: ["es"],
      fileName: () => "_worker.js",
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
await writeFile(
  resolve("dist/_routes.json"),
  JSON.stringify(
    {
      version: 1,
      include: [
        "/api",
        "/api/*",
        "/products/*",
        ...privateEntryPaths.map((path) => "/" + path + "/*"),
      ],
      exclude: [],
    },
    null,
    2,
  ) + "\n",
);
console.log(
  "Generated Cloudflare API routing and live product previews; static assets bypass Functions.",
);
