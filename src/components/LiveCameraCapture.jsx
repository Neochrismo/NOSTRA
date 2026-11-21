
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { createDraftId } from "../lib/draft-id";
import { saveCapture, protectStorage } from "../lib/camera-store";
import { mediaUrl } from "../lib/camera-api";

const MAX_CAPTURES = 12;
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MAX_RECORDING_MS = 30_000;

const CAMERA_CONSTRAINTS = {
  video: {
    facingMode: { ideal: "environment" },
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
  audio: false,
};

function getErrorMessage(error) {
  switch (error?.name) {
    case "NotAllowedError":
      return "Camera access was denied. Allow camera access in your browser settings.";
    case "NotFoundError":
      return "No compatible camera was found on this device.";
    case "NotReadableError":
      return "The camera is being used by another application.";
    case "OverconstrainedError":
      return "Your camera does not support the requested settings.";
    default:
      return error?.message || "An unexpected camera error occurred.";
  }
}

function stopStream(stream) {
  stream?.getTracks().forEach((track) => {
    if (track.readyState !== "ended") track.stop();
  });
}

function getSupportedMimeType() {
  if (typeof MediaRecorder === "undefined") return null;

  return [
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ].find((type) => MediaRecorder.isTypeSupported(type)) || null;
}

function CapturePreview({ capture }) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!(capture.blob instanceof Blob)) return undefined;

    const url = URL.createObjectURL(capture.blob);

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview({ blob: capture.blob, url });

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [capture.blob]);

  const hasBlob = capture.blob instanceof Blob;

  if (!hasBlob && capture.status !== "READY") {
    return (
      <p className="p-3 text-sm text-stone-600">
        Incomplete upload. Resume on the device holding its
        capture, or remove it.
      </p>
    );
  }

  const source = hasBlob
    ? preview?.blob === capture.blob
      ? preview.url
      : ""
    : capture.url
      ? mediaUrl(capture.url)
      : "";

  if (!source) {
    return (
      <div className="flex h-36 items-center justify-center rounded-lg bg-stone-100 text-sm text-stone-600">
        {hasBlob ? "Loading preview…" : "Preview unavailable"}
      </div>
    );
  }

  return capture.mediaType === "IMAGE" ? (
    <img
      src={source}
      alt="Live product capture"
      loading="lazy"
      className="h-36 w-full rounded-lg object-cover"
    />
  ) : (
    <video
      controls
      playsInline
      preload="metadata"
      src={source}
      aria-label="Live product video capture"
      className="h-36 w-full rounded-lg bg-black object-cover"
    />
  );
}

export default function LiveCameraCapture({
  draft,
  draftKey,
  userId,
  captures = [],
  onChanged,
  onRemove,
  disabled = false,
  onActivity,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);

  const mountedRef = useRef(false);
  const startLockRef = useRef(false);
  const captureLockRef = useRef(false);
  const requestIdRef = useRef(0);
  const pendingCloseRef = useRef(false);

  const draftRef = useRef(draft);
  const callbacksRef = useRef({
    onChanged,
    onRemove,
    onActivity,
  });

  const [cameraOn, setCameraOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [secureCamera] = useState(
    () =>
      typeof window !== "undefined" &&
      window.isSecureContext &&
      Boolean(navigator.mediaDevices?.getUserMedia)
  );

  // Synchronize the latest draft and callbacks after rendering.
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    callbacksRef.current = {
      onChanged,
      onRemove,
      onActivity,
    };
  }, [onChanged, onRemove, onActivity]);

  useEffect(() => {
    onActivity?.(recording || saving);
  }, [recording, saving, onActivity]);

  const clearRecordingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseCamera = useCallback(() => {
    const currentStream = streamRef.current;
    streamRef.current = null;

    const preview = videoRef.current;

    if (preview) {
      preview.pause();
      preview.srcObject = null;
    }

    stopStream(currentStream);

    if (mountedRef.current) {
      setCameraOn(false);
    }
  }, []);

  const stopRecording = useCallback(() => {
    const currentRecorder = recorderRef.current;

    if (!currentRecorder) return;

    clearRecordingTimer();

    if (currentRecorder.state === "recording") {
      try {
        currentRecorder.stop();
      } catch (stopError) {
        if (mountedRef.current) {
          setError(getErrorMessage(stopError));
        }
      }
    }
  }, [clearRecordingTimer]);

  const closeCamera = useCallback(() => {
    requestIdRef.current += 1;
    pendingCloseRef.current = true;

    if (recorderRef.current?.state === "recording") {
      stopRecording();
      return;
    }

    if (captureLockRef.current) {
      return;
    }

    pendingCloseRef.current = false;
    releaseCamera();
  }, [releaseCamera, stopRecording]);

  // Camera lifecycle and page visibility.
  useEffect(() => {
    mountedRef.current = true;

    // Capture the DOM node for use during cleanup.
    // This fixes react-hooks/exhaustive-deps.
    const videoElement = videoRef.current;

    function handleVisibilityChange() {
      if (document.hidden) {
        closeCamera();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;

      clearRecordingTimer();

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      const currentRecorder = recorderRef.current;

      if (currentRecorder?.state === "recording") {
        try {
          currentRecorder.stop();
        } catch {
          // Recorder may already be stopping.
        }
      }

      const currentStream = streamRef.current;
      streamRef.current = null;
      stopStream(currentStream);

      // Use the stable DOM reference captured above.
      if (videoElement) {
        videoElement.srcObject = null;
      }
    };
  }, [clearRecordingTimer, closeCamera]);

  const startCamera = async () => {
    if (
      startLockRef.current ||
      captureLockRef.current ||
      disabled ||
      !secureCamera ||
      captures.length >= MAX_CAPTURES
    ) {
      return;
    }

    startLockRef.current = true;
    const requestId = ++requestIdRef.current;

    setStarting(true);
    setError("");

    let acquiredStream = null;

    try {
      acquiredStream =
        await navigator.mediaDevices.getUserMedia(
          CAMERA_CONSTRAINTS
        );

      if (
        !mountedRef.current ||
        document.hidden ||
        requestId !== requestIdRef.current
      ) {
        stopStream(acquiredStream);
        return;
      }

      const preview = videoRef.current;

      if (!preview) {
        throw new Error("Camera preview is unavailable.");
      }

      streamRef.current = acquiredStream;
      preview.srcObject = acquiredStream;

      await preview.play();

      if (
        !mountedRef.current ||
        document.hidden ||
        requestId !== requestIdRef.current
      ) {
        releaseCamera();
        return;
      }

      setCameraOn(true);
      void protectStorage().catch(() => false);
    } catch (cameraError) {
      stopStream(acquiredStream);

      if (streamRef.current === acquiredStream) {
        streamRef.current = null;
      }

      if (
        mountedRef.current &&
        requestId === requestIdRef.current
      ) {
        releaseCamera();
        setError(getErrorMessage(cameraError));
      }
    } finally {
      startLockRef.current = false;

      if (mountedRef.current) {
        setStarting(false);
      }
    }
  };

  const persistCapture = async ({
    blob,
    mediaType,
    capturedAt,
    durationSeconds,
    draftSnapshot,
    draftKeySnapshot,
    userIdSnapshot,
  }) => {
    if (!(blob instanceof Blob) || blob.size === 0) {
      throw new Error("The capture is empty.");
    }

    if (blob.size > MAX_FILE_SIZE) {
      throw new Error(
        "The capture exceeds 25 MB. Record a shorter video."
      );
    }

    const capture = {
      id: createDraftId(),
      draftKey: draftKeySnapshot,
      userId: userIdSnapshot,
      blob,
      mediaType,
      capturedAt,
      durationSeconds,
    };

    await saveCapture(capture, draftSnapshot);

    if (mountedRef.current) {
      await callbacksRef.current.onChanged?.(capture);
    }

    return capture;
  };

  const takePhoto = async () => {
    if (
      captureLockRef.current ||
      startLockRef.current ||
      disabled ||
      captures.length >= MAX_CAPTURES
    ) {
      return;
    }

    captureLockRef.current = true;
    setSaving(true);
    setError("");

    const draftSnapshot = draftRef.current;
    const draftKeySnapshot = draftKey;
    const userIdSnapshot = userId;

    try {
      const currentStream = streamRef.current;
      const preview = videoRef.current;

      if (
        !currentStream?.getVideoTracks().some(
          (track) => track.readyState === "live"
        )
      ) {
        throw new Error(
          "The camera disconnected. Open it again."
        );
      }

      if (!preview?.videoWidth || !preview?.videoHeight) {
        throw new Error(
          "Wait for the camera preview before taking a photo."
        );
      }

      const canvas = document.createElement("canvas");

      const scale = Math.min(
        1,
        1600 /
          Math.max(preview.videoWidth, preview.videoHeight)
      );

      canvas.width = Math.round(preview.videoWidth * scale);
      canvas.height = Math.round(preview.videoHeight * scale);

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error(
          "This browser could not prepare the photo."
        );
      }

      context.drawImage(
        preview,
        0,
        0,
        canvas.width,
        canvas.height
      );

      const capturedAt = new Date().toISOString();
      const barHeight = Math.min(40, canvas.height);

      context.fillStyle = "rgba(0, 0, 0, 0.65)";
      context.fillRect(
        0,
        canvas.height - barHeight,
        canvas.width,
        barHeight
      );

      context.fillStyle = "#ffffff";
      context.font = "16px sans-serif";

      context.fillText(
        `ABARO camera · ${capturedAt}`,
        10,
        canvas.height - 12,
        Math.max(1, canvas.width - 20)
      );

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error("Unable to create the photo."));
          },
          "image/jpeg",
          0.85
        );
      });

      await persistCapture({
        blob,
        mediaType: "IMAGE",
        capturedAt,
        draftSnapshot,
        draftKeySnapshot,
        userIdSnapshot,
      });
    } catch (captureError) {
      if (mountedRef.current) {
        setError(
          `Capture was not saved: ${getErrorMessage(captureError)}`
        );
      }
    } finally {
      captureLockRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }

      if (pendingCloseRef.current) {
        pendingCloseRef.current = false;
        releaseCamera();
      }
    }
  };

  const startRecording = () => {
    if (
      captureLockRef.current ||
      startLockRef.current ||
      disabled ||
      captures.length >= MAX_CAPTURES
    ) {
      return;
    }

    captureLockRef.current = true;
    setError("");

    try {
      const currentStream = streamRef.current;

      if (
        !currentStream?.getVideoTracks().some(
          (track) => track.readyState === "live"
        )
      ) {
        throw new Error(
          "The camera disconnected. Open it again."
        );
      }

      const mimeType = getSupportedMimeType();

      if (!mimeType) {
        throw new Error(
          "This browser does not support WebM or MP4 recording."
        );
      }

      const draftSnapshot = draftRef.current;
      const draftKeySnapshot = draftKey;
      const userIdSnapshot = userId;

      const chunks = [];
      const capturedAt = new Date().toISOString();
      const startedAt = Date.now();

      let recordingFailed = false;
      let finalizing = false;

      const instance = new MediaRecorder(currentStream, {
        mimeType,
        videoBitsPerSecond: 1_000_000,
      });

      recorderRef.current = instance;

      instance.ondataavailable = (event) => {
        if (event.data?.size > 0) {
          chunks.push(event.data);
        }
      };

      instance.onerror = () => {
        recordingFailed = true;

        if (mountedRef.current) {
          setError(
            "Video recording failed. Please retake this clip."
          );
        }

        if (instance.state === "recording") {
          stopRecording();
        }
      };

      instance.onstop = async () => {
        if (finalizing) return;
        finalizing = true;

        clearRecordingTimer();

        if (mountedRef.current) {
          setRecording(false);
          setSaving(true);
        }

        try {
          if (recordingFailed) {
            throw new Error(
              "The recording could not be completed."
            );
          }

          const durationSeconds = Math.min(
            30,
            Math.max(
              1,
              Math.ceil((Date.now() - startedAt) / 1000)
            )
          );

          const blob = new Blob(chunks, {
            type: instance.mimeType || mimeType,
          });

          await persistCapture({
            blob,
            mediaType: "SHORT_VIDEO",
            capturedAt,
            durationSeconds,
            draftSnapshot,
            draftKeySnapshot,
            userIdSnapshot,
          });
        } catch (recordError) {
          if (mountedRef.current) {
            setError(
              `Video was not saved: ${getErrorMessage(recordError)}`
            );
          }
        } finally {
          if (recorderRef.current === instance) {
            recorderRef.current = null;
          }

          instance.ondataavailable = null;
          instance.onerror = null;
          instance.onstop = null;

          captureLockRef.current = false;

          if (mountedRef.current) {
            setSaving(false);
            setRecording(false);
          }

          if (pendingCloseRef.current) {
            pendingCloseRef.current = false;
            releaseCamera();
          }
        }
      };

      instance.start(1000);
      setRecording(true);

      timerRef.current = window.setTimeout(() => {
        if (instance.state === "recording") {
          stopRecording();
        }
      }, MAX_RECORDING_MS);
    } catch (recordError) {
      captureLockRef.current = false;
      recorderRef.current = null;

      clearRecordingTimer();

      if (mountedRef.current) {
        setRecording(false);
        setError(getErrorMessage(recordError));
      }
    }
  };

  const completed = captures.filter(
    (capture) =>
      capture &&
      (capture.blob instanceof Blob ||
        capture.status === "READY")
  );

  const photos = completed.filter(
    (capture) => capture.mediaType === "IMAGE"
  ).length;

  const videos = completed.filter(
    (capture) => capture.mediaType === "SHORT_VIDEO"
  ).length;

  const atLimit = captures.length >= MAX_CAPTURES;
  const busy = starting || recording || saving;

  return (
    <section className="space-y-4 rounded-xl border p-4">
      <h3 className="text-lg font-bold">
        Live product photos and videos
      </h3>

      <p className="text-sm">
        At least four captures: one photo, one video, and
        two more of either. Up to 12 captures; videos stop
        after 30 seconds.
      </p>

      <p role="status" className="text-sm font-medium">
        {completed.length} / 4 minimum · {photos} photos ·{" "}
        {videos} videos
      </p>

      <p className="text-sm text-gray-600">
        Completed captures are saved on this device.
        Use Save draft &amp; captures or Publish to queue
        them. Queued uploads resume when this page is
        connected. Keep this browser&apos;s site data because
        clearing it removes unsent captures.
      </p>

      {!secureCamera && (
        <p
          role="status"
          className="rounded-lg bg-amber-50 p-3 text-amber-900"
        >
          Live camera capture requires HTTPS or localhost
          and a browser with camera support. You can still
          edit your listing details.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label="Live camera preview"
        className={`w-full max-h-80 rounded-lg bg-black ${
          cameraOn ? "" : "hidden"
        }`}
      />

      <div className="flex flex-wrap gap-3">
        {!cameraOn ? (
          <button
            type="button"
            disabled={
              !secureCamera ||
              disabled ||
              busy ||
              atLimit
            }
            onClick={startCamera}
            className="rounded-lg bg-green-700 px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {starting
              ? "Opening camera…"
              : "Open live camera"}
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={disabled || busy || atLimit}
              onClick={takePhoto}
              className="rounded-lg border px-4 py-2 disabled:opacity-50"
            >
              Take photo
            </button>

            {!recording ? (
              <button
                type="button"
                disabled={disabled || busy || atLimit}
                onClick={startRecording}
                className="rounded-lg border px-4 py-2 disabled:opacity-50"
              >
                Record video
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="rounded-lg bg-red-700 px-4 py-2 text-white"
              >
                Stop recording
              </button>
            )}

            <button
              type="button"
              disabled={saving || starting}
              onClick={closeCamera}
              className="px-2 py-2 underline disabled:opacity-50"
            >
              Close camera
            </button>
          </>
        )}
      </div>

      {recording && (
        <p role="status" className="text-sm text-red-700">
          Recording in progress. Maximum duration: 30 seconds.
        </p>
      )}

      {saving && (
        <p role="status" className="text-sm text-green-800">
          Saving capture on this device…
        </p>
      )}

      {atLimit && (
        <p className="text-sm text-amber-800">
          Maximum of 12 captures reached. Remove an
          existing capture to add another.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {captures.map((capture) => (
          <article
            key={capture.id}
            className="min-w-0 rounded-lg border p-2"
          >
            <CapturePreview capture={capture} />

            <p className="mt-2 text-xs text-stone-600">
              Captured{" "}
              {capture.capturedAt &&
              !Number.isNaN(
                new Date(capture.capturedAt).getTime()
              )
                ? new Date(
                    capture.capturedAt
                  ).toLocaleString()
                : "Unknown date"}
            </p>

            <p className="mt-1 text-xs">
              {capture.status === "READY"
                ? "Uploaded"
                : capture.blob
                  ? "Saved on this device"
                  : "Upload incomplete"}
            </p>

            <button
              type="button"
              disabled={
                disabled ||
                recording ||
                saving ||
                starting
              }
              onClick={() =>
                callbacksRef.current.onRemove?.(capture)
              }
              className="mt-2 text-sm text-red-700 underline disabled:opacity-50"
            >
              Remove capture
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
