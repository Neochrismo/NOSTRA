// Page cancellation and the network deadline must both remain effective.
export function requestSignal(signal, milliseconds = 30000) {
  const deadline = AbortSignal.timeout(milliseconds);
  return signal ? AbortSignal.any([signal, deadline]) : deadline;
}

// Settle the UI even when a browser or connection ignores fetch cancellation.
// The deadline covers reading the response body as well as receiving headers.
export async function requestWithDeadline(
  operation,
  { signal, milliseconds = 30000 } = {},
) {
  const controller = new AbortController();
  let timer;
  let cancel;
  const interrupted = new Promise((_, reject) => {
    cancel = () => {
      const error =
        signal?.reason || new DOMException("Request cancelled.", "AbortError");
      reject(error);
      controller.abort(error);
    };
    if (signal?.aborted) {
      cancel();
      return;
    }
    signal?.addEventListener("abort", cancel, { once: true });
    timer = setTimeout(() => {
      const error = Object.assign(
        new Error(
          "The server is taking too long to respond. Your entered details are kept. Please retry.",
        ),
        { code: "REQUEST_TIMEOUT" },
      );
      reject(error);
      controller.abort(error);
    }, milliseconds);
  });
  try {
    return await Promise.race([
      Promise.resolve().then(() => {
        if (controller.signal.aborted)
          throw (
            controller.signal.reason ||
            new DOMException("Request cancelled.", "AbortError")
          );
        return operation(controller.signal);
      }),
      interrupted,
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
