import ShippingDetailsForm from "../components/ShippingDetailsForm";
import { weightUnits, newShippingDetails } from "../lib/shipping";
import { listingSubmissionReadiness } from "../lib/listing-submission-readiness";
import {
  createListingDraft,
  restoreListingDraft,
  mergeListingCaptures,
  editableKeys,
} from "../lib/listing-draft";
import { uploadSavedCaptures } from "../lib/upload-saved-captures";
import { captureReadiness } from "../lib/capture-readiness";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useCatalogue } from "../context/catalogue-context";
import {
  chooseCategory,
  chooseSubcategory,
  listingPayload,
} from "../lib/seller-form";
import { displayUnit } from "../lib/product-unit";
import {
  loadDraft,
  saveDraft,
  listCaptures,
  removeCapture,
  clearDraft,
} from "../lib/camera-store";
import { cameraRequest } from "../lib/camera-api";
import LiveCameraCapture from "../components/LiveCameraCapture";
const style = "w-full rounded-lg border border-gray-300 p-2 bg-white";
export default function ListingEditor({
  userId,
  profile,
  onRefreshProfile,
  refreshingProfile,
  initial,
  seed,
  onSaved,
  onCancel,
  onNew,
  onDraftId,
}) {
  const {
    categories,
    products,
    loading,
    error: catalogueError,
    retry: reloadCatalogue,
  } = useCatalogue();
  const key = `${userId}:${initial?.id || "new"}`;
  const [outcome, setOutcome] = useState(null);
  const [draft, setDraft] = useState(
    () => seed || createListingDraft(key, userId, profile, initial),
  );
  const current = useRef(draft);
  useEffect(() => {
    onDraftId?.(draft.clientDraftId);
  }, [draft.clientDraftId, onDraftId]);
  const confirmation = useRef(null);
  const capturesRef = useRef([]);
  const [remoteKnown, setRemoteKnown] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [restoreError, setRestoreError] = useState("");
  const [mediaLoading, setMediaLoading] = useState(Boolean(initial?.id));
  const [mediaError, setMediaError] = useState("");
  const running = useRef(false);
  const controller = useRef(null);
  const mounted = useRef(true);
  const [captures, setCaptures] = useState([]);
  const [remote, setRemote] = useState([]);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [storageWarning, setStorageWarning] = useState("");
  const [uploadPaused, setUploadPaused] = useState(false);
  const pauseRef = useRef(false);
  const [syncing, setSyncing] = useState(false);
  const [captureBusy, setCaptureBusy] = useState(false);
  const syncRef = useRef(null);
  const update = (value) => {
    current.current = value;
    if (mounted.current) setDraft(value);
  };
  const retryRemote = async () => {
    const id = current.current?.productId;
    if (!id || syncing) return;
    setMediaLoading(true);
    setMediaError("");
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 10000);
    try {
      const result = await cameraRequest(`/products/${id}/media`, {
        signal: abort.signal,
      });
      if (mounted.current) {
        setRemote(result.data);
        setRemoteKnown(true);
      }
    } catch {
      if (mounted.current)
        setMediaError(
          "Uploaded captures could not be checked. Retry when connected.",
        );
    } finally {
      clearTimeout(timer);
      if (mounted.current) setMediaLoading(false);
    }
  };
  const refreshCaptures = async (capture) => {
    if (
      capture?.draftKey === (current.current.captureKey || key) &&
      capture.userId === userId
    ) {
      if (mounted.current)
        setCaptures((rows) => [
          ...rows.filter((row) => row.id !== capture.id),
          capture,
        ]);
      return;
    }
    const saved = await listCaptures(current.current.captureKey || key);
    if (mounted.current) setCaptures(saved.filter((c) => c.userId === userId));
  };
  useEffect(() => {
    mounted.current = true;
    let active = true;
    const mediaAbort = new AbortController();
    let mediaTimer;
    const restore = async () => {
      let saved = seed || (await loadDraft(key));
      if (!active) return;
      if (!saved && initial) {
        const unfinished = await loadDraft(`${userId}:new`);
        if (!active) return;
        if (
          unfinished?.userId === userId &&
          unfinished.productId === initial.id
        ) {
          saved = {
            ...unfinished,
            key,
            captureKey: unfinished.captureKey || `${userId}:new`,
          };
          void saveDraft(saved).catch(() => {});
        }
      }
      if (!active) return;
      const value = restoreListingDraft(saved, current.current, initial);
      // Text is available independently of local blobs and network media requests.
      current.current = value;
      setDraft(value);
      if (value.alreadySubmitted) setOutcome("submitted");
      const fetchRemote = async () => {
        if (!value.productId) {
          if (active) setMediaLoading(false);
          return;
        }
        setMediaLoading(true);
        setMediaError("");
        mediaTimer = setTimeout(() => mediaAbort.abort(), 10000);
        try {
          const result = await cameraRequest(
            `/products/${value.productId}/media`,
            { signal: mediaAbort.signal },
          );
          if (active) {
            setRemote(result.data);
            setRemoteKnown(true);
            if (result.listing) {
              const reconciled = restoreListingDraft(
                current.current,
                current.current,
                result.listing,
              );
              current.current = reconciled;
              setDraft(reconciled);
              if (reconciled.alreadySubmitted) {
                setOutcome("submitted");
                void saveDraft(reconciled).catch(() => {});
              }
            }
          }
        } catch {
          if (active)
            setMediaError(
              "Uploaded captures could not be checked. Your listing details and local captures are still available. Retry before submitting.",
            );
        } finally {
          clearTimeout(mediaTimer);
          if (active) setMediaLoading(false);
        }
      };
      void fetchRemote();
      const local = await listCaptures(value.captureKey || key);
      if (!active) return;
      setCaptures(local.filter((c) => c.userId === userId));
      setRestoreError("");
      setRestoring(false);
    };
    restore().catch((error) => {
      if (active) setRestoreError(error.message);
    });
    return () => {
      active = false;
      mounted.current = false;
      clearTimeout(mediaTimer);
      mediaAbort.abort();
      controller.current?.abort();
    };
    // This component is keyed by account/listing; retry never discards saved captures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, userId, restoreAttempt]);
  useEffect(() => {
    if (restoring || syncing || outcome) return;
    const timer = setTimeout(
      () =>
        saveDraft(draft).catch((error) => {
          if (mounted.current)
            setFailure(
              `Draft could not be saved on this device: ${error.message}`,
            );
        }),
      250,
    );
    return () => clearTimeout(timer);
  }, [draft, restoring, syncing, outcome]);
  const combined = mergeListingCaptures(captures, remote, remoteKnown);
  capturesRef.current = combined;
  const readiness = captureReadiness(combined);
  const submissionReadiness = listingSubmissionReadiness({
    verificationStatus: profile.verificationStatus,
    dashboardEnabled: profile.dashboardEnabled,
    verificationUnderReview: profile.verificationUnderReview,
    restoring,
    syncing,
    captureBusy,
    mediaLoading,
    mediaError,
    captureReadiness: readiness,
  });
  const retryRestore = () => {
    setRestoreError("");
    setRestoreAttempt((n) => n + 1);
  };
  const sync = async () => {
    const value = current.current;
    if (
      pauseRef.current ||
      restoring ||
      (mediaLoading && value?.wantsPublish) ||
      !value?.wantsSync ||
      running.current ||
      !navigator.onLine ||
      captureBusy
    )
      return;
    running.current = true;
    setSyncing(true);
    setFailure("");
    setOutcome(value.wantsPublish ? "uploading" : "saving");
    const abort = new AbortController();
    controller.current = abort;
    const signal = abort.signal;
    let work = { ...value };
    try {
      if (work.wantsPublish) {
        const query = new URLSearchParams({
          subcategoryId: work.fields.subcategoryId,
          ...(work.productId ? { productId: work.productId } : {}),
        });
        const eligibility = await cameraRequest(
          `/verification/eligibility?${query}`,
          { signal },
        );
        if (!eligibility.data.allowed)
          throw Object.assign(new Error(eligibility.data.message), {
            status: 409,
          });
      }
      // Captures are already durable. Uploading does not depend on more device writes.
      if (!work.productId) {
        setMessage("Saving listing draft…");
        const result = await cameraRequest("/products", {
          method: "POST",
          signal,
          body: {
            ...listingPayload(work.fields, "DRAFT"),
            clientDraftId: work.clientDraftId,
          },
        });
        work = {
          ...work,
          productId: result.data.id,
          serverVersion: result.data.updatedAt,
          dirty: result.responseStatus !== 201,
          catalogueName:
            result.data.catalogueProduct?.name || work.catalogueName,
          serverStatus: result.data.status,
        };
        update(work);
      }
      if (work.dirty) {
        setMessage("Saving listing details…");
        const body = Object.fromEntries(
          editableKeys.map((field) => [field, work.fields[field]]),
        );
        const result = await cameraRequest(`/products/${work.productId}`, {
          method: "PATCH",
          signal,
          body: { ...body, expectedUpdatedAt: work.serverVersion },
        });
        work = {
          ...work,
          dirty: false,
          serverVersion: result.data.updatedAt,
          serverStatus: result.data.status,
        };
        update(work);
      }
      const uploadedCaptures = await uploadSavedCaptures(
        work.productId,
        capturesRef.current,
        signal,
        {
          onStage: ({ phase, overallPercent, total, finished }) => {
            if (!mounted.current) return;
            setMessage(
              phase === "preparing"
                ? `Preparing your captures · ${finished} of ${total} finished`
                : `Uploading media: ${overallPercent}% · ${finished} of ${total} finished`,
            );
          },
          onUploaded: (capture) => {
            if (mounted.current) {
              setCaptures((rows) =>
                rows.map((row) => (row.id === capture.id ? capture : row)),
              );
              const metadata = { ...capture };
              delete metadata.blob;
              setRemote((rows) => [
                ...rows.filter((r) => r.id !== capture.id),
                metadata,
              ]);
            }
          },
        },
      );
      if (mounted.current) {
        setRemote((rows) => [
          ...new Map(
            [
              ...rows,
              ...uploadedCaptures.map((capture) => {
                const metadata = { ...capture };
                delete metadata.blob;
                return metadata;
              }),
            ].map((c) => [c.id, c]),
          ).values(),
        ]);
        setRemoteKnown(true);
      }
      if (!work.wantsPublish && work.serverStatus !== "DRAFT") {
        const saved = await cameraRequest(
          `/products/${work.productId}/status`,
          { method: "PATCH", signal, body: { status: "DRAFT" } },
        );
        work = {
          ...work,
          serverStatus: "DRAFT",
          serverVersion: saved.data.updatedAt,
        };
      }
      if (work.wantsPublish) {
        const published = await cameraRequest(
          `/products/${work.productId}/status`,
          { method: "PATCH", signal, body: { status: "ACTIVE" } },
        );
        if (mounted.current) {
          update(createListingDraft(key, userId, profile, null));
          setCaptures([]);
          setRemote([]);
          setOutcome("submitted");
          setMessage("");
          setStorageWarning("");
          reloadCatalogue();
        }
        void clearDraft(key, {
          captureKey: work.captureKey || key,
          clientDraftId: work.clientDraftId,
          userId,
        }).catch(() => {
          if (mounted.current)
            setStorageWarning(
              "Your submission succeeded. This browser could not remove its local copies yet; they have been kept.",
            );
        });
        if (key !== `${userId}:new`)
          void clearDraft(`${userId}:new`, {
            captureKey: false,
            clientDraftId: work.clientDraftId,
          }).catch(() => {});
        if (key !== `${userId}:${work.productId}`)
          void clearDraft(`${userId}:${work.productId}`, {
            captureKey: false,
            clientDraftId: work.clientDraftId,
          }).catch(() => {});
        await onSaved({ published: true, product: published.data }).catch(
          () => {
            if (mounted.current)
              setMessage(
                "Your submission succeeded. Reopen Your listings to refresh the list.",
              );
          },
        );
      } else {
        work = { ...work, wantsSync: false };
        update(work);
        setOutcome("saved");
        setMessage("");
        setStorageWarning("");
        void Promise.all([
          saveDraft(work),
          saveDraft({ ...work, key: `${userId}:${work.productId}` }),
        ]).catch(() => {
          if (mounted.current)
            setStorageWarning(
              "Your draft and captures are saved on the server. This browser could not save the latest progress; its original captures have been kept.",
            );
        });
        await onSaved({ published: false }).catch(() => {
          if (mounted.current)
            setMessage(
              "Your draft was saved. Reopen Your listings to refresh the list.",
            );
        });
      }
    } catch (error) {
      if (!mounted.current) return;
      if (pauseRef.current && signal.aborted) {
        update(work);
        setMessage("Upload paused. Your captures are kept.");
        setFailure("");
        return;
      }
      // Do not loop every 15 seconds on a deterministic device/server error.
      if (
        ["DEVICE_STORAGE", "CAPTURE_READ_FAILED"].includes(error.code) ||
        error.name === "QuotaExceededError" ||
        (error.status && error.status < 500)
      ) {
        pauseRef.current = true;
        setUploadPaused(true);
        work = { ...work, wantsSync: false };
        void saveDraft(work).catch(() => {});
      }
      update(work);
      setMessage("");
      setFailure(
        error.status === 401
          ? "Sign in again to resume. Your captures are kept."
          : error.status === 409
            ? `${error.message} Your captures are kept. Return to the draft to resolve this before retrying.`
            : `${error.message || "The connection was interrupted."} Your existing captures are kept. Retry the upload when ready.`,
      );
    } finally {
      running.current = false;
      if (mounted.current) setSyncing(false);
    }
  };
  useEffect(() => {
    if (outcome) {
      confirmation.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      confirmation.current?.focus({ preventScroll: true });
    }
  }, [outcome]);
  useEffect(() => {
    syncRef.current = sync;
  });
  useEffect(() => {
    if (
      !restoring &&
      !mediaLoading &&
      !captureBusy &&
      draft.wantsSync &&
      !pauseRef.current
    )
      void syncRef.current?.();
  }, [restoring, mediaLoading, captureBusy, draft.wantsSync]);
  useEffect(() => {
    const resume = () => syncRef.current?.();
    const offline = () => controller.current?.abort();
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    const interval = setInterval(resume, 15000);
    return () => {
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
      clearInterval(interval);
    };
  }, []);
  const submit = async (event) => {
    event.preventDefault();
    if (syncing || captureBusy || restoring) return;
    const publish = event.nativeEvent.submitter?.value === "ACTIVE";
    if (publish && !submissionReadiness.ready) {
      setFailure(submissionReadiness.missing.join(" "));
      return;
    }
    const queued = {
      ...current.current,
      wantsSync: true,
      wantsPublish: publish,
    };
    try {
      pauseRef.current = false;
      setUploadPaused(false);
      setStorageWarning("");
      if (!navigator.onLine) await saveDraft(queued);
      else
        void saveDraft(queued).catch(() => {
          if (mounted.current && current.current?.wantsSync)
            setStorageWarning(
              "This browser could not save upload progress. Uploading can continue while this page is open; your existing captures are kept.",
            );
        });
      update(queued);
      setOutcome(publish ? "uploading" : "saving");
      setMessage(
        navigator.onLine
          ? "Preparing upload…"
          : "Saved on this device. Upload will resume when this page is open and the connection returns.",
      );
      await sync();
    } catch (error) {
      setFailure(`Unable to save this draft locally: ${error.message}`);
    }
  };
  const remove = async (capture) => {
    try {
      if (
        draft.productId &&
        (capture.serverRegistered || remote.some((m) => m.id === capture.id))
      ) {
        if (!navigator.onLine)
          throw new Error(
            "Reconnect before removing an already-uploaded capture.",
          );
        await cameraRequest(
          `/products/${draft.productId}/media/${capture.id}`,
          { method: "DELETE" },
        );
        setRemote((rows) => rows.filter((r) => r.id !== capture.id));
        const fresh = await cameraRequest(`/products/${draft.productId}`);
        update({ ...current.current, serverVersion: fresh.data.updatedAt });
      }
      await removeCapture(capture.id);
      await refreshCaptures();
    } catch (error) {
      setFailure(error.message);
    }
  };
  const latest = async () => {
    try {
      const response = await cameraRequest(`/products/${draft.productId}`);
      const fields = { ...draft.fields };
      for (const field of editableKeys)
        fields[field] = response.data[field] ?? (field === "shippingDetails" ? null : "");
      update({
        ...current.current,
        fields,
        serverVersion: response.data.updatedAt,
        dirty: false,
        wantsSync: false,
      });
      setFailure("");
      setMessage(
        "Loaded the server’s latest text and stock. Your local captures were kept.",
      );
    } catch (error) {
      setFailure(error.message);
    }
  };
  const anotherListing = async () => {
    try {
      const previous = current.current;
      if (previous.productId)
        await saveDraft({
          ...previous,
          key: `${userId}:${previous.productId}`,
        });
      onNew?.(createListingDraft(`${userId}:new`, userId, profile, null));
    } catch (error) {
      setFailure(error.message);
    }
  };
  const startNew = () => {
    const previous = current.current;
    // A fresh capture namespace keeps old acknowledgements/cleanup away from
    // the next listing. No video copying or synchronous cleanup is necessary.
    if (previous.productId)
      void saveDraft({
        ...previous,
        key: `${userId}:${previous.productId}`,
      }).catch(() => {});
    onNew?.(createListingDraft(`${userId}:new`, userId, profile, null));
  };
  if (outcome)
    return (
      <section
        ref={confirmation}
        tabIndex={-1}
        className="scroll-mt-28 outline-none max-w-2xl rounded-xl border bg-green-50 p-6 space-y-4"
        aria-live="polite"
      >
        <h2 className="text-2xl font-bold">
          {outcome === "submitted"
            ? "Thank you! Your listing was sent for approval"
            : outcome === "saved"
              ? "Your draft has been saved"
              : navigator.onLine
                ? "Uploading your listing"
                : "Your listing is saved on this device"}
        </h2>
        <p>
          {outcome === "submitted"
            ? "Your photos, videos and listing details were submitted successfully. Your product will be published once it passes approval."
            : outcome === "saved"
              ? readiness.ready
                ? "Your captures have uploaded. Your listing is not public yet. Review the details and submit for approval when ready."
                : "Your listing is not public yet. Continue the draft to finish the required live photos and videos before submitting for approval."
              : "Keep this page open to finish uploading. If your connection is unavailable, your completed captures remain on this device and uploading resumes when the connection returns. Your listing has not been submitted for approval yet."}
        </p>
        {message && <p role="status">{message}</p>}
        {failure && (
          <p role="alert" className="text-red-700">
            {failure}
          </p>
        )}
        {storageWarning && (
          <p role="status" className="text-amber-800">
            {storageWarning}
          </p>
        )}
        <div className="flex flex-wrap gap-4">
          {outcome !== "submitted" && outcome !== "saved" && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => {
                pauseRef.current = false;
                setUploadPaused(false);
                setFailure("");
                update({ ...current.current, wantsSync: true });
                void sync();
              }}
              className="bg-green-700 text-white px-4 py-2 rounded-lg disabled:opacity-50"
            >
              {uploadPaused ? "Resume upload" : "Retry upload"}
            </button>
          )}
          {outcome !== "submitted" && (
            <button
              type="button"
              onClick={() => {
                pauseRef.current = true;
                controller.current?.abort();
                setUploadPaused(true);
                setOutcome(null);
                setMessage(
                  "Upload paused. Your captures are kept. Edit the draft and save or submit when ready.",
                );
              }}
              className="underline"
            >
              {outcome === "saved"
                ? "Continue draft / finish uploading"
                : "Return to draft"}
            </button>
          )}
          {(outcome === "saved" || outcome === "submitted") && (
            <button
              type="button"
              onClick={startNew}
              className="bg-green-700 text-white px-4 py-2 rounded-lg"
            >
              List a new product
            </button>
          )}
          <Link to="/" className="underline">
            Go back to home
          </Link>
        </div>
        {(outcome === "saving" || outcome === "uploading") && (
          <p className="text-sm">
            Leaving this page pauses unfinished uploads. Return to this listing
            on this device to continue. Do not clear this browser’s site data.
          </p>
        )}
      </section>
    );
  const fields = draft.fields;
  const set = (patch) =>
    update({
      ...current.current,
      fields: { ...current.current.fields, ...patch },
      dirty: true,
    });
  const category = categories.find((c) => c.id === fields.categoryId);
  const subcategory = category?.subcategories.find(
    (s) => s.id === fields.subcategoryId,
  );
  return (
    <section className="space-y-5">
      <h2 className="text-2xl font-bold">
        {draft.productId ? "Edit listing" : "Create a product listing"}
      </h2>
      {message && (
        <p role="status" className="bg-green-50 p-3 rounded-lg">
          {message}
        </p>
      )}
      {failure && (
        <p role="alert" className="text-red-700">
          {failure}
        </p>
      )}
      <aside className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2">
        <p className="font-semibold">
          For approval: at least 4 live captures, including 1 photo and 1 video.
        </p>
        <p className="text-sm">
          {readiness.total} / 4 captures · {readiness.photos} photos ·{" "}
          {readiness.videos} videos. Drafts can be saved with fewer captures.
        </p>
        <p className="text-sm" role="status">
          {mediaLoading
            ? "Checking the captures already uploaded for this listing…"
            : readiness.message}
        </p>
      </aside>
      {restoring && !restoreError && (
        <p role="status">
          Checking this device for unsent changes and captures…
        </p>
      )}
      {restoreError && (
        <div role="alert" className="bg-red-50 p-4 rounded-xl">
          <p>{restoreError}</p>
          <p>
            Your saved listing is shown below. Close other ABAROVIA tabs, then
            retry to recover local changes before editing. Do not clear site
            data.
          </p>
          <button
            type="button"
            onClick={retryRestore}
            className="underline mt-2"
          >
            Retry device storage
          </button>
        </div>
      )}
      {mediaLoading && (
        <p role="status">
          Checking already-uploaded captures… You can edit listing details
          meanwhile.
        </p>
      )}
      {mediaError && (
        <div role="alert">
          <p>{mediaError}</p>
          <button
            type="button"
            disabled={syncing}
            onClick={retryRemote}
            className="underline"
          >
            Retry uploaded captures
          </button>
        </div>
      )}
      {!initial && draft.productId && (
        <button
          type="button"
          disabled={syncing || captureBusy || restoring}
          onClick={anotherListing}
          className="text-green-700 underline mr-4"
        >
          Start another listing (keep this draft)
        </button>
      )}
      {draft.productId && (
        <button
          type="button"
          disabled={syncing || restoring}
          onClick={latest}
          className="underline text-sm"
        >
          Load latest server details (replaces local text, keeps captures)
        </button>
      )}
      {loading && <p>Loading catalogue choices…</p>}
      {catalogueError && (
        <p role="alert">
          Catalogue choices are unavailable. Your saved draft and captures
          remain on this device.
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={syncing || restoring} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <label>
              Category *
              <select
                className={style}
                required
                disabled={!!draft.productId}
                value={fields.categoryId}
                onChange={(e) =>
                  update({
                    ...current.current,
                    fields: chooseCategory(fields, e.target.value),
                    dirty: true,
                  })
                }
              >
                <option value="">Choose category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subcategory *
              <select
                className={style}
                required
                disabled={!!draft.productId || !fields.categoryId}
                value={fields.subcategoryId}
                onChange={(e) =>
                  update({
                    ...current.current,
                    fields: chooseSubcategory(fields, e.target.value),
                    dirty: true,
                  })
                }
              >
                <option value="">Choose subcategory</option>
                {(category?.subcategories || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            Product *
            <select
              className={style}
              required
              disabled={!!draft.productId || !fields.subcategoryId}
              value={fields.catalogueProductId}
              onChange={(e) => {
                const chosen = products.find(
                  (p) => p.databaseId === e.target.value,
                );
                set({
                  catalogueProductId: e.target.value,
                  customProductName: "",
                  title: chosen?.name || "",
                  description: chosen?.description || "",
                });
              }}
            >
              <option value="">Choose product</option>
              {draft.productId &&
                fields.catalogueProductId !== "__custom__" &&
                !products.some(
                  (p) => p.databaseId === fields.catalogueProductId,
                ) && (
                  <option value={fields.catalogueProductId}>
                    {initial?.catalogueProduct?.name ||
                      draft.catalogueName ||
                      fields.customProductName ||
                      fields.title}
                  </option>
                )}
              {products
                .filter((p) => p.subcategory.id === fields.subcategoryId)
                .map((p) => (
                  <option key={p.databaseId} value={p.databaseId}>
                    {p.name}
                  </option>
                ))}
              <option value="__custom__">
                My product is not listed — enter a name
              </option>
            </select>
          </label>
          {fields.catalogueProductId === "__custom__" && (
            <label className="block">
              Product name *
              <input
                className={style}
                required
                disabled={!!draft.productId}
                minLength={2}
                maxLength={100}
                value={fields.customProductName}
                onChange={(e) =>
                  set({
                    customProductName: e.target.value,
                    title:
                      !fields.title || fields.title === fields.customProductName
                        ? e.target.value
                        : fields.title,
                  })
                }
              />
            </label>
          )}
          <p className="text-sm text-gray-500">
            {category?.name} / {subcategory?.name}
          </p>
          <label className="block">
            Listing title *
            <input
              className={style}
              required
              minLength={2}
              maxLength={160}
              value={fields.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          </label>
          <label className="block">
            Product description *
            <textarea
              className={style}
              required
              minLength={10}
              maxLength={10000}
              value={fields.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </label>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              ["price", "Price per unit", "0.01", "0.01", "9999999999.99"],
              [
                "stockQuantity",
                "Stock quantity",
                "0",
                "0.001",
                "999999999.999",
              ],
              [
                "minOrderQuantity",
                "Minimum order",
                "0.001",
                "0.001",
                "999999999.999",
              ],
            ].map(([name, label, min, step, max]) => (
              <label key={name}>
                {label} *
                <input
                  className={style}
                  type="number"
                  required
                  min={min}
                  step={step}
                  max={max}
                  value={fields[name]}
                  onChange={(e) => set({ [name]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Currency *
              <input
                className={style}
                required
                minLength={3}
                maxLength={3}
                value={fields.currency}
                onChange={(e) => set({ currency: e.target.value })}
              />
            </label>
            <label>
              Selling unit *
              <select
                className={style}
                value={fields.unit}
                onChange={(e) =>
                  set({
                    unit: e.target.value,
                    shippingDetails: {
                      ...newShippingDetails(),
                      ...(fields.shippingDetails || {}),
                      unitWeightKg: weightUnits[e.target.value] ?? "",
                    },
                  })
                }
              >
                {[
                  "KG",
                  "GRAM",
                  "TONNE",
                  "BAG",
                  "SACK",
                  "BASKET",
                  "BUNCH",
                  "CRATE",
                  "PIECE",
                  "LITRE",
                  "BUNDLE",
                  "OTHER",
                ].map((u) => (
                  <option key={u} value={u}>
                    {u === "OTHER" ? "Custom unit…" : displayUnit({ unit: u })}
                  </option>
                ))}
              </select>
            </label>
            {fields.unit === "OTHER" && (
              <label>
                Unit name *
                <input
                  className={style}
                  required
                  maxLength={30}
                  value={fields.unitLabel}
                  onChange={(e) => set({ unitLabel: e.target.value })}
                />
              </label>
            )}
            <ShippingDetailsForm
              unit={fields.unit}
              value={fields.shippingDetails}
              onChange={(value) => set({ shippingDetails: value })}
            />
            <label>
              Delivery for this product
              <select
                className={style}
                value={fields.deliveryMode || "FLEXIBLE"}
                onChange={(e) => set({ deliveryMode: e.target.value })}
              >
                <option value="FLEXIBLE">
                  Seller delivery or approved ABAROVIA providers
                </option>
                <option value="SELLER_DELIVERY">
                  I arrange delivery for this product
                </option>
                <option value="PLATFORM_OPTIONS">
                  Suggest approved ABAROVIA providers
                </option>
              </select>
              <span className="block text-xs text-stone-500 mt-2">
                Set your pickup location and seller delivery rates in{" "}
                <Link className="underline text-green-800" to="/sell/delivery">
                  Delivery options & pricing
                </Link>
                . Buyers can message you before ordering and agree direct
                delivery.
              </span>
            </label>
            <label>
              Grade
              <input
                className={style}
                maxLength={80}
                value={fields.grade}
                onChange={(e) => set({ grade: e.target.value })}
              />
            </label>
            {["originCountry", "originState", "originLga"].map((name) => (
              <label key={name}>
                {
                  {
                    originCountry: "Country code *",
                    originState: "State / region",
                    originLga: "LGA / locality",
                  }[name]
                }
                <input
                  className={style}
                  required={name === "originCountry"}
                  maxLength={name === "originCountry" ? 2 : 100}
                  value={fields[name]}
                  onChange={(e) => set({ [name]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <LiveCameraCapture
            draft={draft}
            draftKey={draft.captureKey || key}
            userId={userId}
            captures={combined}
            onChanged={refreshCaptures}
            onRemove={remove}
            disabled={syncing}
            onActivity={setCaptureBusy}
          />
          {profile.verificationStatus !== "VERIFIED" && (
            <p className="text-sm text-amber-900">
              Save your draft while verification is pending.{" "}
              <Link to="/profile" className="underline">
                Complete seller verification in Profile Settings
              </Link>{" "}
              to submit for approval.
            </p>
          )}
          {profile.kind === "INDIVIDUAL" && (
            <p className="text-sm text-stone-600">
              Five new listing submissions per subcategory each calendar month
              (Lagos time). Editing or resubmitting the same listing does not
              use another slot.
            </p>
          )}
          <div
            id="listing-submission-checklist"
            className={`rounded-xl border p-4 text-sm ${submissionReadiness.ready ? "bg-green-50 border-green-200 text-green-900" : "bg-amber-50 border-amber-200 text-amber-950"}`}
          >
            {syncing ? (
              <p role="status">
                Your listing is being saved or submitted. Keep this page open.
              </p>
            ) : submissionReadiness.ready ? (
              <p>
                ✓ Your listing can be submitted for approval. Required form
                fields must also be complete.
              </p>
            ) : (
              <>
                <p className="font-semibold">
                  Before Submit for approval becomes available:
                </p>
                <ul className="list-disc pl-5 mt-2 space-y-1">
                  {submissionReadiness.missing.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            )}
            {profile.verificationStatus !== "VERIFIED" && (
              <div className="mt-3 flex flex-wrap gap-4">
                <Link to="/profile" className="font-medium underline">
                  Open seller verification
                </Link>
                <button
                  type="button"
                  disabled={refreshingProfile || syncing}
                  onClick={onRefreshProfile}
                  className="underline disabled:opacity-50"
                >
                  {refreshingProfile
                    ? "Checking verification…"
                    : "Check latest verification status"}
                </button>
              </div>
            )}
          </div>
          <p id="capture-submission-help" className="text-sm text-gray-600">
            {readiness.message}
          </p>
          <p className="text-sm text-gray-600">
            Saving edits returns the listing to draft. Submit for approval after
            its required live captures finish uploading.
          </p>
          <div className="flex gap-4">
            <button
              type="submit"
              value="DRAFT"
              disabled={captureBusy || syncing}
              className="bg-green-700 text-white rounded-lg px-4 py-2 disabled:opacity-50"
            >
              Save draft & captures
            </button>
            <button
              type="submit"
              value="ACTIVE"
              disabled={!submissionReadiness.ready}
              aria-describedby="listing-submission-checklist capture-submission-help"
              className="bg-green-700 text-white rounded-lg px-4 py-2 disabled:opacity-50"
            >
              Submit for approval
            </button>
            {initial && (
              <button type="button" onClick={onCancel} className="underline">
                Back to new listing
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </section>
  );
}
