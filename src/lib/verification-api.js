import { normalizeCaptureContentType } from "./capture-content-type.js";
import { requestSignal } from "./request-signal.js";
import { API_BASE } from "./api-base.js";
export async function verificationRequest(
  path = "",
  { method = "GET", body, signal } = {},
) {
  const response = await fetch(`${API_BASE}/seller/verification${path}`, {
    method,
    credentials: "include",
    signal: requestSignal(signal, 30000),
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      result.error?.details?.map((item) => item.message).join(" ") ||
        result.error?.message ||
        "Unable to complete verification.",
    );
  return result.data;
}
export function uploadVerificationEvidence(
  id,
  slot,
  blob,
  duration,
  onProgress,
  challenge,
) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `${API_BASE}/seller/verification/${id}/evidence/${slot}`);
    xhr.withCredentials = true;
    xhr.timeout = 90000;
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader(
      "X-Evidence-Type",
      normalizeCaptureContentType(blob.type),
    );
    if (duration) xhr.setRequestHeader("X-Capture-Duration", String(duration));
    if (challenge) xhr.setRequestHeader("X-Verification-Challenge", challenge);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress(Math.round((event.loaded * 100) / event.total));
    };
    xhr.onerror = () =>
      reject(new Error("Upload interrupted. Keep this page open and retry."));
    xhr.ontimeout = () =>
      reject(
        new Error(
          "Upload timed out. Retry when connected. Reselect a document if needed; an unsent selfie recording stays in this page.",
        ),
      );
    xhr.onload = () => {
      let result;
      try {
        result = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error("Unable to read the upload response. Please retry."));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(result.data);
      else
        reject(
          new Error(
            result.error?.details?.map((item) => item.message).join(" ") ||
              result.error?.message ||
              "Upload failed. Please retry.",
          ),
        );
    };
    xhr.send(blob);
  });
}
