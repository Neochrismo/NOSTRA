import { useEffect, useRef, useState } from 'react';
export default function VerificationCamera({ challenge, disabled, onRecorded, onActivity }) {
  const preview = useRef(null), stream = useRef(null), recorder = useRef(null), timer = useRef(null), mounted = useRef(false), opening = useRef(false);
  const [open, setOpen] = useState(false), [starting, setStarting] = useState(false), [recording, setRecording] = useState(false), [seconds, setSeconds] = useState(0), [error, setError] = useState('');
  useEffect(() => { onActivity?.(recording || starting); }, [recording, starting, onActivity]);
  useEffect(() => {
    mounted.current = true;
    function release() { if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; clearInterval(timer.current); }
    const hidden = () => { if (document.hidden) { release(); setOpen(false); } };
    document.addEventListener('visibilitychange', hidden);
    return () => { mounted.current = false; release(); document.removeEventListener('visibilitychange', hidden); };
  }, []);
  async function startCamera() {
    if (opening.current) return;
    opening.current = true;setStarting(true);setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Live verification needs HTTPS and a browser supporting camera recording.');
      const source = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: true });
      if (!mounted.current || document.hidden) { source.getTracks().forEach((track)=>track.stop()); return; }
      stream.current = source; preview.current.srcObject = source;setOpen(true);await preview.current.play();
    } catch(error) { stream.current?.getTracks().forEach((track)=>track.stop());stream.current=null;setOpen(false);setError(error.name === 'NotAllowedError' ? 'Allow camera and microphone access to record your verification video.' : error.message); }
    finally { opening.current=false;if(mounted.current)setStarting(false); }
  }
  function record() {
    if (recorder.current?.state === 'recording') return;
    try {
      const type = ['video/mp4','video/webm;codecs=vp8,opus','video/webm'].find((item)=>MediaRecorder.isTypeSupported(item));
      if (!type || !stream.current?.active) throw new Error('Open your camera again to record.');
      const instance = new MediaRecorder(stream.current, { mimeType:type, videoBitsPerSecond:700000 });
      recorder.current = instance;
      const chunks = [], began = Date.now();let failed=false;
      instance.ondataavailable = (event)=>{if(event.data.size)chunks.push(event.data);};
      instance.onerror=()=>{failed=true;if(mounted.current)setError('Recording failed. Please record again.');};
      instance.onstop=()=>{
        clearInterval(timer.current);stream.current?.getTracks().forEach((track)=>track.stop());stream.current=null;
        if(!mounted.current)return;
        setOpen(false);setRecording(false);
        const duration = Math.min(20,Math.floor((Date.now()-began)/1000));
        if (failed || duration<5) { setError('Record for at least five seconds, showing your face and saying the code.');return; }
        const blob = new Blob(chunks,{type:type.startsWith('video/mp4')?'video/mp4':'video/webm'});
        if(!blob.size || blob.size>12*1024*1024){setError('The recording is too large or empty. Please record a shorter clip.');return;}
        onRecorded(blob,duration);
      };
      instance.start(250);setSeconds(0);setRecording(true);setError('');
      timer.current=setInterval(()=>{const elapsed=Math.floor((Date.now()-began)/1000);setSeconds(elapsed);if(elapsed>=20 && instance.state==='recording')instance.stop();},250);
    } catch(error){setError(error.message);}
  }
  return <div className="rounded-xl border p-4 space-y-3">
    <h4 className="font-semibold">Live selfie video</h4><p className="text-sm">Show your face clearly and say this code aloud: <strong className="tracking-widest text-lg">{challenge}</strong>. Record for 5–20 seconds. Use your front camera in good light.</p>
    <video ref={preview} autoPlay muted playsInline className={`${open?'block':'hidden'} w-full max-h-80 rounded-lg bg-black`} />
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    <div className="flex gap-4 items-center flex-wrap">{!open?<button type="button" disabled={disabled||starting} onClick={startCamera} className="border rounded-lg px-4 py-3 disabled:opacity-50">{starting?'Opening camera…':'Open selfie camera'}</button>:recording?<><span role="status">Recording · {seconds}s</span><button type="button" disabled={seconds<5} onClick={()=>recorder.current?.stop()} className="border rounded-lg px-4 py-3 disabled:opacity-50">Finish recording</button></>:<><button type="button" disabled={disabled} onClick={record} className="bg-green-800 text-white rounded-lg px-4 py-3">Start recording</button><button type="button" onClick={()=>{stream.current?.getTracks().forEach((track)=>track.stop());stream.current=null;setOpen(false);}} className="underline">Close camera</button></>}</div>
  </div>;
}
