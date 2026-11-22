import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { NotificationsContext } from "./notifications-context";
import {
  notificationRequest,
  refreshNotifications,
} from "../lib/notifications-api";
import {
  startNotificationPolling,
  notificationState,
} from "../lib/notification-polling.js";
export default function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const [state, setState] = useState(null);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const stop = startNotificationPolling({
      document,
      window,
      isOnline: () => navigator.onLine !== false,
      load: async ({ force }) => {
        const result = await notificationRequest("/summary", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted)
          setState((previous) =>
            notificationState(previous, userId, result.data, { force }),
          );
      },
    });
    return () => {
      stop();
      controller.abort();
    };
  }, [userId]);
  const current =
    state?.owner === userId && userId
      ? state
      : { unreadMessages: 0, unreadNotifications: 0, revision: 0 };
  return (
    <NotificationsContext.Provider
      value={{ ...current, refresh: refreshNotifications }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}
