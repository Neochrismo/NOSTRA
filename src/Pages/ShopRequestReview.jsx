import { API_BASE } from '../lib/api-base';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
const base = API_BASE;
async function reviewApi(path = '', body) {
  const response = await fetch(`${base}/admin/shop-requests${path}`, { credentials: 'include', method: body ? 'PATCH' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'Unable to load shop requests.');
  return result.data;
}
function Queue() {
  const [status, setStatus] = useState('PENDING');
  const [state, setState] = useState(null);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const key = `${status}/${attempt}`;
  useEffect(() => {
    let active = true;
    reviewApi(`?status=${status}`).then((rows) => { if (active) setState({ key, rows }); }).catch((error) => { if (active) setState({ key, error: error.message }); });
    return () => { active = false; };
  }, [status, key]);
  const decide = async (row, decision) => {
    if (busy) return;
    const reviewNote = (notes[row.id] || '').trim();
    if (reviewNote.length < 3) { setMessage('Add a reviewer note before making a decision.'); return; }
    setBusy(true); setMessage('');
    try { await reviewApi(`/${row.id}`, { decision, reviewNote }); setAttempt((n) => n + 1); setMessage('Review saved.'); }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  const labels = { name: 'Account name', kind: 'Seller type', displayName: 'Shop name', description: 'Description', country: 'Country', state: 'State / region', lga: 'LGA / locality' };
  return <>
    <label className="block my-5">Request status <select className="border rounded-lg p-2" value={status} onChange={(e) => setStatus(e.target.value)}>{['PENDING','APPROVED','REJECTED','CANCELLED'].map((s) => <option key={s}>{s}</option>)}</select></label>
    {message && <p role="status" className="p-3 bg-gray-50 mb-5">{message}</p>}
    {state?.key !== key ? <p role="status">Loading requests…</p> : state.error ? <p role="alert">{state.error}</p> : <div className="space-y-6">{!state.rows.length && <p>No requests with this status.</p>}{state.rows.map((row) => <article className="border rounded-xl p-5" key={row.id}>
      <h2 className="text-xl font-bold">{row.profile.displayName} — {row.type === 'EDIT' ? 'Edit request' : 'Shop deletion'}</h2><p className="text-sm text-gray-500">Requested by {row.requestedBy.name} · {row.requestedBy.email}</p><p className="my-3">{row.reason}</p>
      {row.type === 'EDIT' ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Detail</th><th className="p-2">Current at submission</th><th className="p-2">Proposed</th></tr></thead><tbody>{Object.entries(labels).map(([field,label]) => <tr key={field} className="border-t"><th className="p-2">{label}</th><td className="p-2 break-words">{row.currentDetails[field]}</td><td className="p-2 break-words">{row.proposedDetails[field]}</td></tr>)}</tbody></table></div> : <p>Approval closes the shop, archives its listings and retains its buyer account and historical records.</p>}
      {row.status === 'PENDING' ? <div className="mt-4"><label className="block">Reviewer note<textarea className="block w-full border rounded-lg p-3 mt-2" maxLength={2000} value={notes[row.id] || ''} onChange={(e) => setNotes({ ...notes, [row.id]: e.target.value })} /></label><div className="flex gap-4 mt-3"><button disabled={busy} className="bg-green-700 text-white px-4 py-2 rounded-lg disabled:opacity-50" onClick={() => decide(row,'APPROVED')}>Approve request</button><button disabled={busy} className="text-red-700 underline" onClick={() => decide(row,'REJECTED')}>Reject request</button></div></div> : <p className="mt-3">Reviewer note: {row.reviewNote || '—'}</p>}
    </article>)}</div>}
  </>;
}
export default function ShopRequestReview() {
  const { user, loading } = useAuth();
  return <main className="max-w-5xl mx-auto p-4 sm:p-8"><h1 className="text-3xl font-bold">Shop change requests</h1>{loading ? <p>Checking access…</p> : !user ? <Link to="/login" state={{ from: '/admin/shop-requests' }}>Sign in</Link> : !user.roles.includes('ADMIN') ? <p>Administrator access is required.</p> : <Queue />}</main>;
}
