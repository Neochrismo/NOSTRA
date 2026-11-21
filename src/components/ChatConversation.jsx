
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { messageRequest } from "../lib/messages-api";
import { createDraftId } from "../lib/draft-id";
import { mergeMessages } from "../lib/chat-timeline";
import { refreshNotifications } from "../lib/notifications-api";

const POLL_INTERVAL = 10000;
const BOTTOM_THRESHOLD = 90;
const MAX_POLL_PAGES = 20;

function isAbortError(error) {
  return error?.name === "AbortError";
}

function getErrorMessage(error) {
  return error?.message || "Something went wrong.";
}

function getMessageContext(message) {
  const product = message.conversation?.product;
  const orderId = message.conversation?.sellerOrderId;

  if (product?.title) return product.title;
  if (orderId) return `Order ${orderId.slice(0, 8).toUpperCase()}`;

  return null;
}

export default function ChatConversation({ id, user }) {
  const userId = user?.id;

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [ready, setReady] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const viewport = useRef(null);
  const timeline = useRef([]);
  const pending = useRef(null);

  const session = useRef(null);
  const scrollSnapshot = useRef(null);

  const olderBusy = useRef(false);
  const sending = useRef(false);
  const sendController = useRef(null);

  const atBottom = useRef(true);
  const lastReadRequest = useRef(null);

  const currentKey = `${id ?? ""}:${userId ?? ""}`;

  // Create a fresh session synchronously when the conversation changes.
  // This prevents stale async responses from modifying the new chat.
  if (!session.current || session.current.key !== currentKey) {
    session.current?.controller.abort();
    sendController.current?.abort();

    session.current = {
      key: currentKey,
      controller: new AbortController(),
      initialized: false,
      loading: false,
      loadingOlder: false,
      messages: [],
      hasOlder: false,
      ready: false,
      readRequest: null,
    };

    timeline.current = [];
    pending.current = null;
    scrollSnapshot.current = null;
    olderBusy.current = false;
    sending.current = false;
    sendController.current = null;
    atBottom.current = true;
    lastReadRequest.current = null;
  }

  const activeSession = session.current;

  const isActive = useCallback(
    (target) =>
      session.current === target &&
      !target.controller.signal.aborted,
    []
  );

  const merge = useCallback(
    (incoming, options = {}, target = session.current) => {
      if (!isActive(target) || !Array.isArray(incoming)) return;

      const { bottom = false, prepend = false } = options;
      const element = viewport.current;

      if (element) {
        const distanceFromBottom =
          element.scrollHeight -
          element.scrollTop -
          element.clientHeight;

        scrollSnapshot.current = {
          target,
          previousHeight: element.scrollHeight,
          previousTop: element.scrollTop,
          prepend,
          bottom:
            bottom ||
            (!prepend &&
              (atBottom.current ||
                distanceFromBottom < BOTTOM_THRESHOLD)),
        };
      } else {
        scrollSnapshot.current = {
          target,
          bottom: true,
          prepend: false,
        };
      }

      const next = mergeMessages(target.messages, incoming);

      target.messages = next;
      timeline.current = next;

      setMessages(next);
    },
    [isActive]
  );

  useLayoutEffect(() => {
    const element = viewport.current;
    const saved = scrollSnapshot.current;

    if (!element || !saved || !isActive(saved.target)) return;

    if (saved.bottom) {
      element.scrollTop = element.scrollHeight;
      atBottom.current = true;
    } else if (saved.prepend) {
      const difference =
        element.scrollHeight - saved.previousHeight;

      element.scrollTop = saved.previousTop + difference;
    } else {
      element.scrollTop = saved.previousTop;
    }

    scrollSnapshot.current = null;
  }, [messages, ready, isActive]);

  const markRead = useCallback(
    async (rows, target) => {
      if (!isActive(target) || !Array.isArray(rows)) return;

      const unread = rows.some(
        (message) =>
          message.senderId !== userId &&
          !message.readAt
      );

      if (!unread || target.readRequest) return;

      const request = messageRequest(
        `/conversations/${id}/read`,
        {
          method: "POST",
          body: {},
          signal: target.controller.signal,
        }
      );

      target.readRequest = request;

      try {
        await request;

        if (!isActive(target)) return;

        // Update locally after the server confirms the read action.
        const now = new Date().toISOString();

        const updated = target.messages.map((message) =>
          message.senderId !== userId && !message.readAt
            ? { ...message, readAt: now }
            : message
        );

        target.messages = updated;
        timeline.current = updated;
        setMessages(updated);

        try {
          await refreshNotifications();
        } catch {
          // Notification refresh should not break chat.
        }
      } catch (error) {
        if (!isAbortError(error) && isActive(target)) {
          // The next successful poll can retry marking messages read.
        }
      } finally {
        if (target.readRequest === request) {
          target.readRequest = null;
        }
      }
    },
    [id, userId, isActive]
  );

  const load = useCallback(
    async (target) => {
      if (
        !isActive(target) ||
        target.loading ||
        document.hidden
      ) {
        return;
      }

      target.loading = true;

      try {
        if (!target.initialized) {
          const result = await messageRequest(
            `/conversations/${id}/messages`,
            { signal: target.controller.signal }
          );

          if (!isActive(target)) return;

          const rows = result.data ?? [];

          merge(rows, { bottom: true }, target);

          target.hasOlder = Boolean(result.pagination?.hasMore);
          target.ready = true;
          target.initialized = true;

          setHasOlder(target.hasOlder);
          setReady(true);

          void markRead(rows, target);
        } else {
          const lastMessage = target.messages.at(-1);

          if (lastMessage?.id) {
            let after = lastMessage.id;
            let more = true;
            let pages = 0;

            while (
              more &&
              pages < MAX_POLL_PAGES &&
              isActive(target)
            ) {
              const result = await messageRequest(
                `/conversations/${id}/messages?after=${encodeURIComponent(
                  after
                )}`,
                { signal: target.controller.signal }
              );

              if (!isActive(target)) return;

              const rows = result.data ?? [];
              const nextAfter = result.pagination?.after;

              if (rows.length) {
                merge(rows, {}, target);
                void markRead(rows, target);
              }

              pages += 1;

              more =
                Boolean(result.pagination?.hasMore) &&
                Boolean(nextAfter) &&
                nextAfter !== after &&
                rows.length > 0;

              if (nextAfter) after = nextAfter;
            }
          }

          // Refresh recent messages to pick up changed read receipts.
          const latest = await messageRequest(
            `/conversations/${id}/messages`,
            { signal: target.controller.signal }
          );

          if (!isActive(target)) return;

          const rows = latest.data ?? [];

          merge(rows, {}, target);
          void markRead(rows, target);
        }

        if (isActive(target)) setError("");
      } catch (error) {
        if (isActive(target) && !isAbortError(error)) {
          setError(getErrorMessage(error));
        }
      } finally {
        target.loading = false;
      }
    },
    [id, merge, markRead, isActive]
  );

  useEffect(() => {
    const target = activeSession;

    // Reset displayed state when switching conversations.
    setConversation(null);
    setMessages([]);
    setReady(false);
    setHasOlder(false);
    setLoadingOlder(false);
    setText("");
    setBusy(false);
    setError("");
    setHistoryError("");

    target.messages = [];
    target.initialized = false;
    target.ready = false;
    target.hasOlder = false;

    const loadConversation = async () => {
      try {
        const result = await messageRequest(
          `/conversations/${id}`,
          { signal: target.controller.signal }
        );

        if (isActive(target)) {
          setConversation(result.data);
        }
      } catch (error) {
        if (isActive(target) && !isAbortError(error)) {
          setError(getErrorMessage(error));
        }
      }
    };

    const poll = () => {
      if (!document.hidden) {
        void load(target);
      }
    };

    void loadConversation();
    poll();

    const timer = window.setInterval(poll, POLL_INTERVAL);

    window.addEventListener("focus", poll);
    document.addEventListener("visibilitychange", poll);

    return () => {
      target.controller.abort();

      window.clearInterval(timer);
      window.removeEventListener("focus", poll);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [activeSession, id, attempt, load, isActive]);

  const older = useCallback(async () => {
    const target = session.current;

    if (
      !isActive(target) ||
      target.loadingOlder ||
      !target.hasOlder ||
      !target.messages.length
    ) {
      return;
    }

    target.loadingOlder = true;
    olderBusy.current = true;

    setLoadingOlder(true);
    setHistoryError("");

    try {
      const first = target.messages[0];

      const result = await messageRequest(
        `/conversations/${id}/messages?before=${encodeURIComponent(
          first.id
        )}`,
        { signal: target.controller.signal }
      );

      if (!isActive(target)) return;

      const rows = result.data ?? [];

      merge(rows, { prepend: true }, target);

      target.hasOlder =
        rows.length > 0 &&
        Boolean(result.pagination?.hasMore);

      setHasOlder(target.hasOlder);

      void markRead(rows, target);
    } catch (error) {
      if (isActive(target) && !isAbortError(error)) {
        setHistoryError(getErrorMessage(error));
      }
    } finally {
      target.loadingOlder = false;

      if (isActive(target)) {
        olderBusy.current = false;
        setLoadingOlder(false);
      }
    }
  }, [id, merge, markRead, isActive]);

  const send = async (event) => {
    event.preventDefault();

    const target = session.current;
    const body = text.trim();

    if (
      !isActive(target) ||
      !target.ready ||
      sending.current ||
      !body
    ) {
      return;
    }

    sending.current = true;
    setBusy(true);
    setError("");

    // Preserve the same clientId when retrying the same message.
    if (!pending.current || pending.current.body !== body) {
      pending.current = {
        clientId: createDraftId(),
        body,
      };
    }

    const draft = pending.current;
    const controller = new AbortController();

    sendController.current = controller;

    try {
      const result = await messageRequest(
        `/conversations/${id}/messages`,
        {
          method: "POST",
          body: draft,
          signal: controller.signal,
        }
      );

      if (!isActive(target) || controller.signal.aborted) {
        return;
      }

      if (result.data) {
        merge(
          [
            {
              ...result.data,
              conversation: {
                product: conversation?.product,
                sellerOrderId: conversation?.sellerOrderId,
              },
            },
          ],
          { bottom: true },
          target
        );
      }

      pending.current = null;
      setText("");

      try {
        await refreshNotifications();
      } catch {
        // Sending succeeded even if notification refresh failed.
      }
    } catch (error) {
      if (isActive(target) && !controller.signal.aborted) {
        setError(
          `${getErrorMessage(error)} Your message remains here; retry to send it.`
        );
      }
    } finally {
      if (sendController.current === controller) {
        sendController.current = null;
      }

      if (isActive(target)) {
        sending.current = false;
        setBusy(false);
      }
    }
  };

  const handleScroll = (event) => {
    const element = event.currentTarget;

    const distanceFromBottom =
      element.scrollHeight -
      element.scrollTop -
      element.clientHeight;

    atBottom.current = distanceFromBottom < BOTTOM_THRESHOLD;

    if (
      element.scrollTop < 40 &&
      hasOlder &&
      !loadingOlder &&
      !historyError &&
      !olderBusy.current
    ) {
      void older();
    }
  };

  const retryConnection = () => {
    const target = session.current;

    if (target?.loading) return;

    setError("");

    // Reconnect without discarding already loaded messages.
    void load(target);

    if (!conversation) {
      setAttempt((value) => value + 1);
    }
  };

  const other = conversation
    ? conversation.buyerId === userId
      ? conversation.seller?.sellerProfile?.displayName ||
        conversation.seller?.name
      : conversation.buyer?.name
    : null;

  return (
    <section className="mt-4">
      <h2 className="text-xl font-semibold">
        {other || "Conversation"}
      </h2>

      <p className="text-xs text-stone-500 mt-1 mb-3">
        Your messages with this{" "}
        {conversation?.buyerId === userId ? "seller" : "buyer"},
        across products and orders.
      </p>

      {conversation?.product && (
        <p className="rounded-lg bg-green-50 p-3 text-sm mb-3">
          Discussing:{" "}
          <strong>{conversation.product.title}</strong>
        </p>
      )}

      {conversation?.sellerOrderId && (
        <p className="text-xs text-stone-500 mb-3">
          Discussing order{" "}
          {conversation.sellerOrderId.slice(0, 8).toUpperCase()}
        </p>
      )}

      <div
        key={currentKey}
        ref={viewport}
        onScroll={handleScroll}
        role="log"
        aria-label="Conversation messages"
        aria-live="polite"
        aria-relevant="additions"
        className="border border-stone-200 rounded-xl p-3 sm:p-4 space-y-3 h-[min(55dvh,32rem)] min-h-64 overflow-y-auto overscroll-contain"
      >
        {loadingOlder && (
          <p
            role="status"
            className="text-center text-xs text-stone-500"
          >
            Loading earlier messages…
          </p>
        )}

        {historyError && (
          <button
            type="button"
            className="text-xs underline text-red-700"
            onClick={older}
          >
            Could not load earlier messages. Retry
          </button>
        )}

        {!ready ? (
          <p role="status">Loading messages…</p>
        ) : !messages.length ? (
          <p className="text-sm text-stone-500">
            No messages yet. Start the conversation below.
          </p>
        ) : !hasOlder ? (
          <p className="text-center text-xs text-stone-400">
            Beginning of conversation
          </p>
        ) : null}

        {messages.map((message) => {
          const ownMessage = message.senderId === userId;
          const context = getMessageContext(message);

          return (
            <article
              key={message.id}
              className={
                "rounded-xl p-3 w-fit max-w-[88%] " +
                (ownMessage
                  ? "bg-green-50 ml-auto"
                  : "bg-stone-100 mr-auto")
              }
            >
              {context && (
                <p className="text-xs font-medium text-green-800 border-b border-green-900/10 pb-1 mb-2">
                  {context}
                </p>
              )}

              <p className="whitespace-pre-wrap break-words text-sm">
                {message.body}
              </p>

              <p className="text-[11px] text-stone-500 mt-1">
                {new Date(message.createdAt).toLocaleString()}
                {ownMessage && message.readAt ? " · Read" : ""}
              </p>
            </article>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700 mt-2">
          {error}{" "}
          <button
            type="button"
            className="underline"
            onClick={retryConnection}
          >
            Retry connection
          </button>
        </p>
      )}

      <form
        onSubmit={send}
        className="flex max-w-2xl items-end gap-2 mt-3"
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">Message</span>

          <textarea
            required
            maxLength={2000}
            disabled={busy || !ready}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Write a message…"
            rows={1}
            className="block w-full min-h-12 max-h-40 resize-y border border-stone-300 rounded-xl p-3 text-base"
          />
        </label>

        <button
          type="submit"
          disabled={busy || !ready || !text.trim()}
          className="shrink-0 rounded-xl bg-green-800 text-white disabled:bg-stone-300 px-4 py-3"
        >
          {busy ? "Sending…" : "Send"}
        </button>
      </form>

      <p className="text-xs text-stone-500 mt-3">
        Agree delivery costs, pickup and timing here before
        choosing direct delivery at checkout.
      </p>
    </section>
  );
}
