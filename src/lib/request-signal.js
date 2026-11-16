// Page cancellation and the network deadline must both remain effective.
export function requestSignal(signal, milliseconds = 30000) {
 const deadline=AbortSignal.timeout(milliseconds);
 return signal?AbortSignal.any([signal,deadline]):deadline;
}
