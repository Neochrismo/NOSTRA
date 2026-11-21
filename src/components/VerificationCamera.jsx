import { useCallback, useEffect, useRef, useState } from "react";

const MIN_SECONDS = 5;
const MAX_SECONDS = 20;
const MAX_FILE_SIZE = 12 * 1024 * 1024;

const SUPPORTED_TYPES = [
  "video/mp4",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export default function VerificationCamera({
  challenge,
  disabled = false,
  onRecorded,
  onActivity,
}) {
  const previewRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const mountedRef = useRef(false);
  const openingRef = useRef(false);
  const requestIdRef = useRef(0);
  const sessionRef = useRef(null);
  const disabledRef = useRef(disabled);
  const challengeRef = useRef(challenge);
  const onRecordedRef = useRef(onRecorded);
  const onActivityRef = useRef(onActivity);

  const [open, setOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");

  // Keep the latest props available to asynchronous callbacks.
  disabledRef.current = disabled;
  challengeRef.current = challenge;
  onRecordedRef.current = onRecorded;
  onActivityRef.current = onActivity;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopTracks = useCallback((source) => {
    source?.getTracks().forEach((track) => {
      if (track.readyState !== "ended") {
        track.stop();
      }
    });
  }, []);

  const releaseStream = useCallback(() => {
    const source = streamRef.current;
    streamRef.current = null;

    if (previewRef.current) {
      previewRef.current.srcObject = null;
    }

    stopTracks(source);
  }, [stopTracks]);

  const cancelCamera = useCallback(() => {
    requestIdRef.current += 1;
    openingRef.current = false;

    clearTimer();

    const session = sessionRef.current;
    if (session) {
      session.cancelled = true;
    }
    sessionRef.current = null;

    const instance = recorderRef.current;
    recorderRef.current = null;

    if (instance && instance.state !== "inactive") {
      try {
        instance.stop();
      } catch {
        // The recorder may already be stopping.
      }
    }

    releaseStream();

    if (mountedRef.current) {
      setOpen(false);
      setStarting(false);
      setRecording(false);
      setSeconds(0);
    }
  }, [clearTimer, releaseStream]);

  // Notify the parent about startup or recording activity.
  useEffect(() => {
    onActivityRef.current?.(starting || recording);
  }, [starting, recording]);

  // Release camera resources on unmount or when tab is hidden.
  useEffect(() => {
    mountedRef.current = true;

    const handleVisibility = () => {
      if (document.hidden) {
        cancelCamera();
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      mountedRef.current = false;
      cancelCamera();

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, [cancelCamera]);

  // Cancel an active camera session when disabled.
  useEffect(() => {
    if (disabled) {
      cancelCamera();
    }
  }, [disabled, cancelCamera]);

  // A changed challenge invalidates an existing recording session.
  const previousChallengeRef = useRef(challenge);

  useEffect(() => {
    if (previousChallengeRef.current !== challenge) {
      previousChallengeRef.current = challenge;
      cancelCamera();
      setError("");
    }
  }, [challenge, cancelCamera]);

  async function startCamera() {
    if (
      disabledRef.current ||
      openingRef.current ||
      streamRef.current ||
      document.hidden
    ) {
      return;
    }

    openingRef.current = true;
    const requestId = ++requestIdRef.current;

    setStarting(true);
    setError("");
    setSeconds(0);

    let source = null;

    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof window.MediaRecorder === "undefined"
      ) {
        throw new Error(
          "Camera recording requires HTTPS or localhost and a supported browser."
        );
      }

      source = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: true,
      });

      if (
        !mountedRef.current ||
        disabledRef.current ||
        document.hidden ||
        requestId !== requestIdRef.current
      ) {
        stopTracks(source);
        return;
      }

      const video = previewRef.current;

      if (!video) {
        throw new Error("Camera preview is unavailable.");
      }

      streamRef.current = source;
      video.srcObject = source;

      await video.play();

      if (
        !mountedRef.current ||
        disabledRef.current ||
        document.hidden ||
        requestId !== requestIdRef.current
      ) {
        if (streamRef.current === source) {
          releaseStream();
        } else {
          stopTracks(source);
        }
        return;
      }

      setOpen(true);
    } catch (err) {
      if (streamRef.current === source) {
        releaseStream();
      } else {
        stopTracks(source);
      }

      if (
        mountedRef.current &&
        requestId === requestIdRef.current
      ) {
        setOpen(false);

        let message =
          err?.message || "Unable to open the camera.";

        if (err?.name === "NotAllowedError") {
          message =
            "Allow camera and microphone access in your browser settings.";
        } else if (err?.name === "NotFoundError") {
          message =
            "No suitable camera or microphone was found.";
        } else if (err?.name === "NotReadableError") {
          message =
            "Your camera or microphone may be in use by another application.";
        } else if (err?.name === "OverconstrainedError") {
          message =
            "Your camera does not support the requested settings.";
        }

        setError(message);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        openingRef.current = false;

        if (mountedRef.current) {
          setStarting(false);
        }
      }
    }
  }

  function record() {
    if (
      disabledRef.current ||
      !open ||
      sessionRef.current ||
      document.hidden
    ) {
      return;
    }

    const source = streamRef.current;

    const hasVideo = source?.getVideoTracks().some(
      (track) => track.readyState === "live"
    );

    const hasAudio = source?.getAudioTracks().some(
      (track) => track.readyState === "live"
    );

    if (!source?.active || !hasVideo || !hasAudio) {
      setError(
        "Camera or microphone is unavailable. Please reopen the camera."
      );
      cancelCamera();
      return;
    }

    const mimeType = SUPPORTED_TYPES.find((type) =>
      MediaRecorder.isTypeSupported(type)
    );

    if (!mimeType) {
      setError(
        "Your browser does not support the required recording formats."
      );
      return;
    }

    let instance;

    try {
      instance = new MediaRecorder(source, {
        mimeType,
        videoBitsPerSecond: 700000,
      });
    } catch (err) {
      setError(err?.message || "Unable to create a recorder.");
      return;
    }

    const session = {
      recorder: instance,
      chunks: [],
      startedAt: 0,
      cancelled: false,
      failed: false,
      failureMessage: "",
      stopping: false,
      challenge,
    };

    sessionRef.current = session;
    recorderRef.current = instance;

    function stopRecording() {
      if (
        session.stopping ||
        session.cancelled ||
        instance.state === "inactive"
      ) {
        return;
      }

      session.stopping = true;
      clearTimer();

      try {
        instance.stop();
      } catch {
        session.failed = true;
        session.failureMessage =
          "Unable to finish the recording.";
        cancelCamera();

        if (mountedRef.current) {
          setError(session.failureMessage);
        }
      }
    }

    session.stop = stopRecording;

    instance.ondataavailable = (event) => {
      if (!session.cancelled && event.data?.size > 0) {
        session.chunks.push(event.data);
      }
    };

    instance.onerror = (event) => {
      session.failed = true;
      session.failureMessage =
        event?.error?.message ||
        "Recording failed. Please try again.";

      if (mountedRef.current && !session.cancelled) {
        setError(session.failureMessage);
      }

      stopRecording();
    };

    instance.onstop = () => {
      clearTimer();

      if (
        session.cancelled ||
        sessionRef.current !== session ||
        !mountedRef.current ||
        disabledRef.current ||
        document.hidden ||
        challengeRef.current !== session.challenge
      ) {
        return;
      }

      sessionRef.current = null;
      recorderRef.current = null;

      releaseStream();

      setOpen(false);
      setRecording(false);
      setSeconds(0);

      if (session.failed) {
        setError(session.failureMessage);
        return;
      }

      const elapsed =
        (performance.now() - session.startedAt) / 1000;

      if (elapsed < MIN_SECONDS) {
        setError(
          `Record for at least ${MIN_SECONDS} seconds.`
        );
        return;
      }

      if (elapsed > MAX_SECONDS + 1) {
        setError(
          "The recording exceeded the allowed duration."
        );
        return;
      }

      const blob = new Blob(session.chunks, {
        type: instance.mimeType || mimeType,
      });

      if (!blob.size) {
        setError(
          "The recording is empty. Please record again."
        );
        return;
      }

      if (blob.size > MAX_FILE_SIZE) {
        setError(
          "The video exceeds 12 MiB. Please record again."
        );
        return;
      }

      const duration = Math.min(
        MAX_SECONDS,
        Math.floor(elapsed)
      );

      try {
        const result = onRecordedRef.current?.(
          blob,
          duration
        );

        // Handle rejected asynchronous callbacks.
        if (result && typeof result.catch === "function") {
          result.catch(() => {
            if (mountedRef.current) {
              setError(
                "Unable to process the video. Please try again."
              );
            }
          });
        }
      } catch {
        setError(
          "Unable to process the video. Please try again."
        );
      }
    };

    try {
      instance.start(250);

      session.startedAt = performance.now();

      setRecording(true);
      setSeconds(0);
      setError("");

      timerRef.current = setInterval(() => {
        if (
          session.cancelled ||
          sessionRef.current !== session
        ) {
          clearTimer();
          return;
        }

        const elapsed =
          (performance.now() - session.startedAt) / 1000;

        setSeconds(
          Math.min(MAX_SECONDS, Math.floor(elapsed))
        );

        if (elapsed >= MAX_SECONDS) {
          stopRecording();
        }
      }, 200);
    } catch (err) {
      cancelCamera();

      if (mountedRef.current) {
        setError(
          err?.message ||
          "Unable to start recording. Please try again."
        );
      }
    }
  }

  function finishRecording() {
    const session = sessionRef.current;

    if (
      !session ||
      session.cancelled ||
      session.stopping ||
      disabledRef.current
    ) {
      return;
    }

    const elapsed =
      (performance.now() - session.startedAt) / 1000;

    if (elapsed >= MIN_SECONDS) {
      session.stop?.();
    }
  }

  function closeCamera() {
    cancelCamera();
    setError("");
  }

  return (
    <div className="rounded-xl border p-4 space-y-3">
      <h4 className="font-semibold">
        Live selfie video
      </h4>

      <p className="text-sm">
        Show your face clearly and say this code aloud:{" "}
        <strong className="tracking-widest text-lg">
          {challenge}
        </strong>
        . Record for {MIN_SECONDS}–{MAX_SECONDS} seconds.
        Use your front camera in good lighting.
      </p>

      <video
        ref={previewRef}
        autoPlay
        muted
        playsInline
        aria-label="Live selfie camera preview"
        className={`${
          open ? "block" : "hidden"
        } w-full max-h-80 rounded-lg bg-black`}
      />

      {error && (
        <p
          role="alert"
          className="text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="flex gap-4 items-center flex-wrap">
        {!open ? (
          <button
            type="button"
            disabled={disabled || starting}
            onClick={startCamera}
            className="border rounded-lg px-4 py-3 disabled:opacity-50"
          >
            {starting
              ? "Opening camera…"
              : "Open selfie camera"}
          </button>
        ) : recording ? (
          <>
            <span role="status" aria-live="off">
              Recording · {seconds}s
            </span>

            <button
              type="button"
              disabled={
                disabled ||
                seconds < MIN_SECONDS ||
                sessionRef.current?.stopping
              }
              onClick={finishRecording}
              className="border rounded-lg px-4 py-3 disabled:opacity-50"
            >
              Finish recording
            </button>

            <button
              type="button"
              onClick={closeCamera}
              className="underline text-red-700"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={record}
              className="bg-green-800 text-white rounded-lg px-4 py-3 disabled:opacity-50"
            >
              Start recording
            </button>

            <button
              type="button"
              onClick={closeCamera}
              className="underline"
            >
              Close camera
            </button>
          </>
        )}
      </div>
    </div>
  );
}
