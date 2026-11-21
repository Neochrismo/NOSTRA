import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateSeo } from "../scripts/prerender-seo.mjs";

test("an unavailable catalogue API stops SEO generation with recovery instructions", async () => {
  const output = await mkdtemp(join(tmpdir(), "abaro-seo-offline-"));
  const server = createServer((request) => request.socket.destroy());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await writeFile(
      join(output, "index.html"),
      '<html><head><!-- SEO:START --><!-- SEO:END --></head><body><div id="root"></div></body></html>',
    );
    await assert.rejects(
      generateSeo({
        outDir: output,
        apiUrl: `http://127.0.0.1:${server.address().port}/api`,
      }),
      (error) => {
        assert.match(error.message, /Start the backend/);
        assert.match(error.message, /SEO_API_URL/);
        assert.match(error.message, /no fallback catalogue was published/);
        return true;
      },
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(output, { recursive: true, force: true });
  }
});
