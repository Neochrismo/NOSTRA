import test from "node:test";
import assert from "node:assert/strict";
import { uploadCapture } from "../src/lib/camera-api.js";
import { uploadVerificationEvidence } from "../src/lib/verification-api.js";

test("saved codec-labelled videos use both upload paths without altering their bytes", async () => {
  const original = globalThis.fetch;
  try {
    for (const type of [
      "video/mp4;codecs=avc1.42e01e,mp4a.40.2",
      "video/webm;codecs=vp8,opus",
    ]) {
      for (const mode of ["auto", "chunked"]) {
        const blob = new Blob(["unchanged saved recording"], { type });
        const capture = {
          id: type + mode,
          blob,
          mediaType: "SHORT_VIDEO",
          durationSeconds: 4,
          capturedAt: new Date().toISOString(),
        };
        let requests = 0;
        globalThis.fetch = async (_url, options) => {
          requests++;
          const meta = JSON.parse(
            mode === "auto"
              ? options.headers["X-Nostra-Capture"]
              : options.body,
          );
          assert.equal(meta.contentType, type.split(";")[0]);
          assert.equal(meta.durationSeconds, 4);
          assert.equal(meta.sizeBytes, blob.size);
          assert.match(meta.checksumSha256, /^[a-f0-9]{64}$/);
          if (mode === "auto") assert.equal(options.body, blob);
          return {
            ok: true,
            status: 200,
            json: async () => ({ data: { id: capture.id, status: "READY" } }),
          };
        };
        assert.equal(
          (
            await uploadCapture(
              "product",
              capture,
              undefined,
              undefined,
              undefined,
              { mode },
            )
          ).status,
          "READY",
        );
        assert.equal(requests, 1);
        assert.equal(blob.type, type);
        assert.equal(await blob.text(), "unchanged saved recording");
      }
    }
  } finally {
    globalThis.fetch = original;
  }
});

test("unsupported formats fail before sending and retain the capture", async () => {
  const original = globalThis.fetch;
  let sent = false;
  const blob = new Blob(["saved recording"], { type: "video/quicktime" });
  try {
    globalThis.fetch = async () => {
      sent = true;
      throw Error("Must not send");
    };
    await assert.rejects(
      uploadCapture("product", { id: "unsupported", blob }),
      (error) =>
        error.code === "CAPTURE_FORMAT_UNSUPPORTED" &&
        /kept/.test(error.message),
    );
    assert.equal(sent, false);
    assert.equal(await blob.text(), "saved recording");
  } finally {
    globalThis.fetch = original;
  }
});

test("identity video uploads normalize the format header without changing the recording", async () => {
  const previous = globalThis.XMLHttpRequest;
  const blob = new Blob(["saved identity recording"], {
    type: "video/mp4;codecs=avc1.42e01e",
  });
  let sent;
  const headers = {};
  try {
    globalThis.XMLHttpRequest = class {
      upload = {};
      open() {}
      setRequestHeader(name, value) {
        headers[name] = value;
      }
      send(body) {
        sent = body;
        this.status = 200;
        this.responseText = JSON.stringify({ data: { uploaded: true } });
        this.onload();
      }
    };
    assert.deepEqual(
      await uploadVerificationEvidence(
        "submission",
        "selfieVideo",
        blob,
        8,
        () => {},
        "challenge",
      ),
      { uploaded: true },
    );
    assert.equal(headers["X-Evidence-Type"], "video/mp4");
    assert.equal(headers["X-Capture-Duration"], "8");
    assert.equal(headers["X-Verification-Challenge"], "challenge");
    assert.equal(sent, blob);
  } finally {
    if (previous === undefined) delete globalThis.XMLHttpRequest;
    else globalThis.XMLHttpRequest = previous;
  }
});
