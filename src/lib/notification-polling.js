export function startNotificationPolling({
  load,
  document,
  window,
  isOnline = () => true,
  now = () => Date.now(),
  setTimer = setInterval,
  clearTimer = clearInterval,
}) {
  let stopped = false,
    busy = false,
    refreshPending = false,
    lastFetched = -Infinity,
    lastActive = now();
  async function poll(force = false) {
    if (stopped || document.visibilityState === "hidden" || !isOnline()) return;
    if (busy) {
      if (force) refreshPending = true;
      return;
    }
    const interval = now() - lastActive >= 120000 ? 120000 : 30000;
    if (!force && now() - lastFetched < interval) return;
    busy = true;
    lastFetched = now();
    try {
      await load({ force });
    } catch {
      /* The provider keeps the last successful counts. */
    } finally {
      busy = false;
      if (refreshPending && !stopped) {
        refreshPending = false;
        void poll(true);
      }
    }
  }
  const activity = () => {
    const wasIdle = now() - lastActive >= 120000;
    lastActive = now();
    if (wasIdle) void poll();
  };
  const focus = () => {
    lastActive = now();
    void poll();
  };
  const refresh = () => {
    void poll(true);
  };
  const visibility = () => {
    if (document.visibilityState !== "hidden") focus();
  };
  const timer = setTimer(() => {
    void poll();
  }, 30000);
  window.addEventListener("focus", focus);
  window.addEventListener("online", refresh);
  window.addEventListener("nostra:notifications", refresh);
  document.addEventListener("visibilitychange", visibility);
  document.addEventListener("pointerdown", activity);
  document.addEventListener("keydown", activity);
  void poll(true);
  return () => {
    stopped = true;
    refreshPending = false;
    clearTimer(timer);
    window.removeEventListener("focus", focus);
    window.removeEventListener("online", refresh);
    window.removeEventListener("nostra:notifications", refresh);
    document.removeEventListener("visibilitychange", visibility);
    document.removeEventListener("pointerdown", activity);
    document.removeEventListener("keydown", activity);
  };
}

export function notificationState(
  previous,
  userId,
  counts,
  { force = false } = {},
) {
  const same = previous?.owner === userId;
  const changed =
    !same ||
    previous.unreadMessages !== counts.unreadMessages ||
    previous.unreadNotifications !== counts.unreadNotifications;
  if (!changed && !force) return previous;
  return {
    owner: userId,
    ...counts,
    revision: same ? previous.revision + 1 : 1,
  };
}
