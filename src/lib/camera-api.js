import { normalizeCaptureContentType } from "./capture-content-type.js";
import { API_BASE, absoluteMediaUrl } from "./api-base.js";
const base = API_BASE;
export const mediaUrl = absoluteMediaUrl;
const directLimit = 4 * 1024 * 1024;
const retryAsChunks = new Set();
const hashes = new WeakMap();
function requestError(result, status) {
  const error = new Error(
    result?.error?.details?.map((d) => d.message).join(" ") ||
      result?.error?.message ||
      `Request failed (${status}).`,
  );
  error.status = status;
  error.code = result?.error?.code;
  return error;
}
export async function cameraRequest(
  path,
  { method = "GET", body, bytes, signal, headers = {}, onUploadProgress } = {},
) {
  const abort = new AbortController();
  const cancel = () => abort.abort(signal?.reason);
  if (signal?.aborted) cancel();
  else signal?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(
    () => {
      timedOut = true;
      abort.abort();
    },
    bytes ? 90000 : 20000,
  );
  const requestHeaders = {
    ...(bytes
      ? { "Content-Type": "application/octet-stream" }
      : body
        ? { "Content-Type": "application/json" }
        : {}),
    ...headers,
  };
  try {
    if (bytes && onUploadProgress && typeof XMLHttpRequest === "function") {
      return await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const stop = () => {
          xhr.abort();
          reject(
            abort.signal.reason ||
              new DOMException("Upload paused.", "AbortError"),
          );
        };
        xhr.open(method, `${base}/seller${path}`);
        xhr.withCredentials = true;
        for (const [name, value] of Object.entries(requestHeaders))
          xhr.setRequestHeader(name, value);
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable)
            onUploadProgress(
              Math.min(99, Math.round((event.loaded / event.total) * 100)),
            );
        };
        const cleanup = () => abort.signal.removeEventListener("abort", stop);
        xhr.onerror = () => {
          cleanup();
          reject(new TypeError("The upload connection was interrupted."));
        };
        xhr.onabort = () => {
          cleanup();
          reject(new DOMException("Upload paused.", "AbortError"));
        };
        xhr.onload = () => {
          cleanup();
          let result;
          try {
            result = xhr.status === 204 ? null : JSON.parse(xhr.responseText);
          } catch {
            reject(new Error("The server returned an unreadable response."));
            return;
          }
          if (xhr.status < 200 || xhr.status >= 300)
            reject(requestError(result, xhr.status));
          else {
            onUploadProgress(100);
            resolve(result ? { ...result, responseStatus: xhr.status } : null);
          }
        };
        if (abort.signal.aborted) {
          stop();
          return;
        }
        abort.signal.addEventListener("abort", stop, { once: true });
        xhr.send(bytes);
      });
    }
    const response = await fetch(`${base}/seller${path}`, {
      method,
      signal: abort.signal,
      credentials: "include",
      headers: requestHeaders,
      body: bytes || (body ? JSON.stringify(body) : undefined),
    });
    const result = response.status === 204 ? null : await response.json();
    if (!response.ok) throw requestError(result, response.status);
    return result ? { ...result, responseStatus: response.status } : null;
  } catch (error) {
    if (timedOut)
      throw new Error(
        "The server did not respond in time. Your captures are kept; retry when connected.",
      );
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
async function checksum(blob, signal) {
  if (!hashes.has(blob))
    hashes.set(
      blob,
      blob
        .arrayBuffer()
        .then((bytes) => crypto.subtle.digest("SHA-256", bytes))
        .then((sum) =>
          [...new Uint8Array(sum)]
            .map((b) => b.toString(16).padStart(2, "0"))
            .join(""),
        ),
    );
  let timer, cancel;
  const interrupted = new Promise((_, reject) => {
    timer = setTimeout(() => {
      hashes.delete(blob);
      reject(
        Object.assign(
          new Error(
            "The saved recording could not be read in time. It has been kept; retry or retake that recording.",
          ),
          { code: "CAPTURE_READ_FAILED" },
        ),
      );
    }, 20000);
    cancel = () =>
      reject(
        signal?.reason || new DOMException("Upload paused.", "AbortError"),
      );
    if (signal?.aborted) cancel();
    else signal?.addEventListener("abort", cancel, { once: true });
  });
  try {
    return await Promise.race([hashes.get(blob), interrupted]);
  } catch (error) {
    hashes.delete(blob);
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
export async function uploadCapture(
  productId,
  capture,
  signal,
  onProgress,
  onRegistered,
  { mode = "auto" } = {},
) {
  const contentType = normalizeCaptureContentType(capture.blob.type);
  if (!["image/jpeg", "video/webm", "video/mp4"].includes(contentType)) {
    throw Object.assign(
      new Error(
        "This saved capture has an unsupported format. Live JPEG photos and MP4 or WebM videos are supported. Your captures have been kept.",
      ),
      { code: "CAPTURE_FORMAT_UNSUPPORTED" },
    );
  }
  const checksumSha256 =
    capture.checksumSha256 || (await checksum(capture.blob, signal));
  if (signal?.aborted)
    throw signal.reason || new DOMException("Upload paused.", "AbortError");
  const metadata = {
    id: capture.id,
    contentType,
    sizeBytes: capture.blob.size,
    checksumSha256,
    capturedAt: capture.capturedAt,
    captureSource: "CAMERA",
    ...(capture.mediaType === "SHORT_VIDEO"
      ? { durationSeconds: capture.durationSeconds }
      : {}),
  };
  if (
    mode === "auto" &&
    capture.blob.size <= directLimit &&
    !retryAsChunks.has(capture.id) &&
    !capture.serverRegistered
  ) {
    try {
      const result = await cameraRequest(
        `/products/${productId}/media/direct`,
        {
          method: "POST",
          bytes: capture.blob,
          signal,
          headers: { "X-Nostra-Capture": JSON.stringify(metadata) },
          onUploadProgress: onProgress,
        },
      );
      if (signal?.aborted)
        throw signal.reason || new DOMException("Upload paused.", "AbortError");
      if (result.data?.status !== "READY")
        throw new Error("Direct upload was not acknowledged.");
      retryAsChunks.delete(capture.id);
      onProgress?.(100);
      return result.data;
    } catch (error) {
      // The same UUID/checksum makes retry safe even if the direct response was lost.
      if (signal?.aborted) throw error;
      if (error.status && ![404, 405, 413].includes(error.status)) throw error;
      retryAsChunks.add(capture.id);
      if (retryAsChunks.size > 128)
        retryAsChunks.delete(retryAsChunks.values().next().value);
      // Continue immediately with resumable registration; no need for another click.
    }
  }
  const registered = await cameraRequest(`/products/${productId}/media`, {
    method: "POST",
    signal,
    body: metadata,
  });
  await onRegistered?.({ checksumSha256 });
  if (registered.data.status === "READY") {
    retryAsChunks.delete(capture.id);
    onProgress?.(100);
    return registered.data;
  }
  const { chunkSize, uploadedParts } = registered.data;
  const count = Math.ceil(capture.blob.size / chunkSize);
  const received = new Set(uploadedParts);
  const missing = Array.from({ length: count }, (_, index) => index).filter(
    (index) => !received.has(index),
  );
  let cursor = 0,
    firstError;
  const abort = new AbortController();
  const cancel = () => abort.abort(signal?.reason);
  if (signal?.aborted) cancel();
  else signal?.addEventListener("abort", cancel, { once: true });
  const progress = () =>
    onProgress?.(Math.round((received.size / count) * 100));
  progress();
  const worker = async () => {
    while (cursor < missing.length && !firstError && !abort.signal.aborted) {
      const index = missing[cursor++];
      try {
        await cameraRequest(
          `/products/${productId}/media/${capture.id}/chunks/${index}`,
          {
            method: "PUT",
            signal: abort.signal,
            bytes: capture.blob.slice(
              index * chunkSize,
              (index + 1) * chunkSize,
            ),
          },
        );
        received.add(index);
        progress();
      } catch (error) {
        if (!firstError) firstError = error;
        abort.abort();
      }
    }
  };
  try {
    await Promise.all(
      Array.from({ length: Math.min(3, missing.length) }, worker),
    );
    if (firstError) throw firstError;
    if (abort.signal.aborted)
      throw signal?.reason || new DOMException("Upload paused.", "AbortError");
  } finally {
    signal?.removeEventListener("abort", cancel);
  }
  const completed = await cameraRequest(
    `/products/${productId}/media/${capture.id}/complete`,
    { method: "POST", signal },
  );
  retryAsChunks.delete(capture.id);
  return completed.data;
}
