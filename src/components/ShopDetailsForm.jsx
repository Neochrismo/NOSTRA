import { useState, useId } from 'react';
import { validateSellerProfile } from '../lib/seller-form';
const style = 'w-full rounded-lg border border-gray-300 p-3 bg-white';
function Field({ label, error, children }) {
  const id = useId();
  return <div><label className="block font-medium mb-1" htmlFor={id}>{label}</label>{children(id)}{error && <p role="alert" className="text-red-600 text-sm mt-1">{error}</p>}</div>;
}
export default function ShopDetailsForm({ profile, requestMode = false, onSubmit, onCancel }) {
  const [details, setDetails] = useState(() => Object.fromEntries(['name','kind','displayName','description','country','state','lga'].map((key) => [key, profile[key] || ''])));
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const submit = async (event) => {
    event.preventDefault(); if (busy) return;
    const found = validateSellerProfile(details);
    if (requestMode && reason.trim().length < 10) found.reason = 'Explain the requested changes in at least 10 characters.';
    setErrors(found);
    if (Object.keys(found).length) { setMessage('Complete all required details.'); return; }
    setBusy(true); setMessage('');
    try { await onSubmit(details, reason.trim()); }
    catch (error) { setMessage(error.message); if (error.details?.length) setErrors(Object.fromEntries(error.details.map((d) => [d.field, d.message]))); }
    finally { setBusy(false); }
  };
  const labels = { name: 'Your full name', displayName: 'Seller or business name', description: 'About your farm or business', country: 'Country code (e.g. NG)', state: 'State / region', lga: 'LGA / locality' };
  return <form onSubmit={submit} noValidate className="space-y-4 max-w-2xl">
    {message && <p role="alert" className="text-red-700 bg-red-50 p-3 rounded-lg">{message}</p>}
    <Field label="Seller type *" error={errors.kind}>{(id) => <select id={id} className={style} value={details.kind} onChange={(e) => setDetails({ ...details, kind: e.target.value })} required><option value="INDIVIDUAL">Individual</option><option value="BUSINESS">Business</option></select>}</Field>
    {Object.entries(labels).map(([key,label]) => <Field key={key} label={`${label} *`} error={errors[key]}>{(id) => key === 'description' ? <textarea id={id} className={style} required maxLength={2000} aria-invalid={!!errors[key]} value={details[key]} onChange={(e) => setDetails({ ...details, [key]: e.target.value })} /> : <input id={id} className={style} required maxLength={key === 'country' ? 2 : 100} aria-invalid={!!errors[key]} value={details[key]} onChange={(e) => setDetails({ ...details, [key]: e.target.value })} />}</Field>)}
    {requestMode && <Field label="Reason for these changes *" error={errors.reason}>{(id) => <textarea id={id} className={style} required maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>}
    <div className="flex gap-4"><button disabled={busy} className="bg-green-700 text-white rounded-lg px-4 py-2 disabled:opacity-50">{busy ? 'Saving…' : requestMode ? 'Submit edit request' : 'Save shop details'}</button><button disabled={busy} type="button" onClick={onCancel} className="underline">Cancel</button></div>
  </form>;
}
