import { createDraftId } from '../lib/draft-id';
import { useEffect, useRef, useState } from 'react';
import { saveCapture, protectStorage } from '../lib/camera-store';
import { mediaUrl } from '../lib/camera-api';
function CapturePreview({ capture }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!capture.blob) return;
    const created = URL.createObjectURL(capture.blob);
    // Object URLs are browser resources and must be created and revoked with this view.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [capture.blob]);
  if (!capture.blob && capture.status !== 'READY') return <p className="text-sm p-3">Incomplete upload. Resume on the device holding its capture, or remove it.</p>;
  const source = capture.blob ? url : mediaUrl(capture.url);
  return capture.mediaType === 'IMAGE' ? <img src={source} alt="Live product capture" className="w-full h-36 object-cover rounded-lg" /> : <video controls playsInline preload="none" src={source} className="w-full h-36 rounded-lg bg-black" />;
}
export default function LiveCameraCapture({ draft, draftKey, userId, captures, onChanged, onRemove, disabled, onActivity }) {
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const captureLock = useRef(false);
  const startLock = useRef(false);
  const video = useRef(null);
  const stream = useRef(null);
  const recorder = useRef(null);
  const timer = useRef(null);
  const mounted = useRef(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { onActivity(recording || saving); }, [recording, saving, onActivity]);
  useEffect(() => {
    mounted.current = true;
    const hidden = () => { if (document.hidden) { if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; setCameraOn(false); } };
    document.addEventListener('visibilitychange', hidden);
    return () => { document.removeEventListener('visibilitychange', hidden); mounted.current = false; clearTimeout(timer.current); if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach((track) => track.stop()); };
  }, []);
  const start = async () => {
    if (startLock.current) return;
    startLock.current = true;
    setStarting(true); setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Live capture needs HTTPS (or localhost) and a browser with camera support.');
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (!mounted.current || document.hidden) { stream.current.getTracks().forEach((t) => t.stop()); return; }
      video.current.srcObject = stream.current;
      setCameraOn(true); await video.current.play();
      void protectStorage().catch(() => false);
    } catch (error) { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; setCameraOn(false); setError(error.name === 'NotAllowedError' ? 'Camera access was denied. Allow camera access in your browser to capture your product.' : error.message); }
    finally { startLock.current = false; if (mounted.current) setStarting(false); }
  };
  const stopCamera = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCameraOn(false); };
  const persist = async (blob, mediaType, capturedAt, durationSeconds) => {
    if (!blob.size || blob.size > 25 * 1024 * 1024) throw new Error('The capture is empty or too large. Record a shorter clip.');
    const capture = { id: createDraftId(), draftKey, userId, blob, mediaType, capturedAt, durationSeconds };
    await saveCapture(capture, draftRef.current);
    if (mounted.current) await onChanged(capture);
  };
  const photo = async () => {
    if (captureLock.current || startLock.current) return;
    captureLock.current = true; onActivity(true);
    setSaving(true); setError('');
    try {
      if (!stream.current?.getVideoTracks().some((track) => track.readyState === 'live')) throw new Error('The camera disconnected. Open it again.');
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1600 / Math.max(video.current.videoWidth, video.current.videoHeight));
      canvas.width = Math.round(video.current.videoWidth * scale); canvas.height = Math.round(video.current.videoHeight * scale);
      if (!canvas.width || !canvas.height) throw new Error('Wait for the camera preview before taking a photo.');
      const context = canvas.getContext('2d'); context.drawImage(video.current, 0, 0, canvas.width, canvas.height);
      const capturedAt = new Date().toISOString();
      context.fillStyle = 'rgba(0,0,0,.65)'; context.fillRect(0, canvas.height - 32, canvas.width, 32);
      context.fillStyle = 'white'; context.font = '16px sans-serif'; context.fillText(`ABARO camera · ${capturedAt}`, 10, canvas.height - 10);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (!blob) throw new Error('Unable to take this photo.');
      await persist(blob, 'IMAGE', capturedAt);
    } catch (error) { setError(`Capture was not saved: ${error.message}`); }
    finally { captureLock.current = false; if (mounted.current) { setSaving(false); onActivity(false); } }
  };
  const record = () => {
    if (captureLock.current || startLock.current) return;
    captureLock.current = true; onActivity(true);
    setError('');
    try {
      if (!stream.current?.getVideoTracks().some((track) => track.readyState === 'live')) throw new Error('The camera disconnected. Open it again.');
      if (!window.MediaRecorder) throw new Error('This browser does not support live video recording.');
      const mimeType = ['video/webm;codecs=vp8','video/webm','video/mp4'].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error('Use a browser supporting WebM or MP4 camera recording.');
      const chunks = []; let recordingFailed = false; const began = Date.now(); const capturedAt = new Date().toISOString();
      const instance = new MediaRecorder(stream.current, { mimeType, videoBitsPerSecond: 1000000 });
      recorder.current = instance;
      instance.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      instance.onerror = () => { recordingFailed = true; if (mounted.current) setError('Video recording failed. Retake this clip.'); };
      instance.onstop = async () => {
        clearTimeout(timer.current);
        if (mounted.current) { setRecording(false); setSaving(true); }
        if (recordingFailed) { captureLock.current = false; if (mounted.current) { setSaving(false); onActivity(false); } return; }
        try { await persist(new Blob(chunks, { type: mimeType.startsWith('video/mp4') ? 'video/mp4' : 'video/webm' }), 'SHORT_VIDEO', capturedAt, Math.min(30, Math.max(1, Math.ceil((Date.now() - began) / 1000)))); }
        catch (error) { if (mounted.current) setError(`Video was not saved: ${error.message}`); }
        finally { captureLock.current = false; if (mounted.current) { setSaving(false); onActivity(false); } }
      };
      instance.start(1000); setRecording(true);
      timer.current = setTimeout(() => { if (instance.state === 'recording') instance.stop(); }, 30000);
    } catch (error) { captureLock.current = false; onActivity(false); setError(error.message); }
  };
  const completed = captures.filter((c) => c.blob || c.status === 'READY');
  const secureCamera = globalThis.isSecureContext !== false;
  const photos = completed.filter((c) => c.mediaType === 'IMAGE').length;
  const videos = completed.filter((c) => c.mediaType === 'SHORT_VIDEO').length;
  return <section className="border rounded-xl p-4 space-y-4">
    <h3 className="font-bold text-lg">Live product photos and videos</h3>
    <p className="text-sm">At least four captures: one photo, one video, and two more of either. Up to 12 captures; videos stop after 30 seconds.</p>
    <p role="status">{completed.length} / 4 minimum · {photos} photos · {videos} videos</p>
    <p className="text-sm text-gray-600">Completed captures are saved on this device. Use Save draft & captures or Publish to queue them; queued uploads resume when this page is connected. Keep this browser’s site data; clearing it removes unsent captures. Finish a recording before leaving the page.</p>
    {!secureCamera && <p role="status" className="bg-amber-50 text-amber-900 p-3 rounded-lg">You can edit and save listing details here. Live camera capture on your phone needs an HTTPS website address; this HTTP connection cannot open the camera.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <video ref={video} autoPlay muted playsInline className={`w-full max-h-80 bg-black rounded-lg ${cameraOn ? '' : 'hidden'}`} />
    <div className="flex flex-wrap gap-3">
      {!cameraOn ? <button type="button" disabled={!secureCamera || disabled || starting || saving || captures.length >= 12} onClick={start} className="bg-green-700 text-white rounded-lg px-4 py-2">{starting ? "Opening camera…" : "Open live camera"}</button> : <>
        <button type="button" disabled={starting || disabled || recording || saving || captures.length >= 12} onClick={photo} className="border rounded-lg px-4 py-2">Take photo</button>
        {!recording ? <button type="button" disabled={starting || disabled || saving || captures.length >= 12} onClick={record} className="border rounded-lg px-4 py-2">Record video</button> : <button type="button" onClick={() => recorder.current?.stop()} className="bg-red-700 text-white px-4 py-2 rounded-lg">Stop recording</button>}
        <button type="button" disabled={recording || saving} onClick={stopCamera} className="underline">Close camera</button>
      </>}
    </div>
    {saving && <p role="status">Saving capture on this device…</p>}
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">{captures.map((capture) => <article key={capture.id} className="border rounded-lg p-2"><CapturePreview capture={capture} /><p className="text-xs mt-2">Captured {new Date(capture.capturedAt).toLocaleString()}</p><p className="text-xs">{capture.status === 'READY' ? 'Uploaded' : 'Saved on this device'}</p><button type="button" disabled={disabled || recording || saving} onClick={() => onRemove(capture)} className="text-red-700 underline text-sm mt-2">Remove capture</button></article>)}</div>
  </section>;
}
