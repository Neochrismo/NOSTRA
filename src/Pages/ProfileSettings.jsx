import SellerVerification from '../components/SellerVerification';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { sellerRequest } from '../lib/seller-api';
import ShopDetailsForm from '../components/ShopDetailsForm';
import ChangePasswordForm from '../components/ChangePasswordForm';
import Footer from '../components/Footer';
function Settings() {
  const { user, refreshUser } = useAuth();
  const [state, setState] = useState({ loading: true, profile: null, requests: [], error: '' });
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState('');
  const [message, setMessage] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([sellerRequest('/profile', { signal: controller.signal }), sellerRequest('/profile/requests', { signal: controller.signal })])
      .then(([profile, requests]) => { if (!controller.signal.aborted) setState({ loading: false, profile: profile.data.profile, requests: requests.data, error: '' }); })
      .catch((error) => { if (!controller.signal.aborted) setState({ loading: false, profile: null, requests: [], error: error.message }); });
    return () => controller.abort();
  }, [attempt]);
  const reload = () => setAttempt((n) => n + 1);
  const pending = state.requests.some((r) => r.status === 'PENDING');
  const verified = state.profile?.verificationStatus === 'VERIFIED';
  const underReview = state.profile?.verificationUnderReview;
  const save = async (details, why) => {
    if (verified) await sellerRequest('/profile/requests', { method: 'POST', body: { type: 'EDIT', reason: why, proposedDetails: details } });
    else await sellerRequest('/profile', { method: 'PATCH', body: details });
    setMode(''); setMessage(verified ? 'Edit request submitted. Your current shop details remain unchanged while it is reviewed.' : 'Shop details saved.');
    reload(); await refreshUser();
  };
  const deleteRequest = async (event) => {
    event.preventDefault(); if (busy) return;
    if (reason.trim().length < 10) { setError('Explain why you want to delete the shop in at least 10 characters.'); return; }
    setBusy(true); setError('');
    try {
      await sellerRequest('/profile/requests', { method: 'POST', body: { type: 'DELETE', reason: reason.trim() } });
      setMode(''); setReason(''); setMessage('Shop deletion request submitted. Your shop remains unchanged until it is approved.'); reload();
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  };
  const cancel = async (id) => {
    setBusy(true); setError('');
    try { await sellerRequest(`/profile/requests/${id}/cancel`, { method: 'PATCH' }); setMessage('Request cancelled.'); reload(); }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  };
  return <>
    <section className="border rounded-xl p-5 mb-8"><h2 className="text-xl font-bold">Your account</h2><Link to="/dashboard" className="inline-block mt-3 mr-4 underline text-green-800">Your dashboards</Link><Link to="/logistics/register" className="inline-block mt-3 mr-4 underline text-green-800">Logistics registration</Link><Link to="/orders" className="inline-block mt-3 mr-4 underline text-green-800">Your orders</Link>{user.roles.includes("SELLER")&&<Link to="/sell/orders" className="inline-block mt-3 underline text-green-800">Seller orders</Link>}{user.roles.includes("ADMIN") && <Link className="inline-block my-3 mr-4 bg-green-800 text-white px-4 py-2 rounded-lg" to="/admin">Open admin dashboard</Link>}{user.roles.includes("ADMIN") && <Link className="text-green-700 underline" to="/admin/shop-requests">Review shop requests</Link>}{user.roles.includes("ADMIN") && <Link className="text-green-700 underline ml-4" to="/admin/listings">Review product listings</Link>}<p className="mt-3">{user.name}</p><p>{user.email}</p>{user.phone && <p>{user.phone}</p>}<p className="text-sm text-gray-500 mt-2">Your account stays available if your shop closes.</p></section>
    <ChangePasswordForm email={user.email} />
    {message && <p role="status" className="bg-green-50 p-4 rounded-xl mb-5">{message}</p>}{error && <p role="alert" className="text-red-700 mb-4">{error}</p>}
    {state.loading ? <p role="status">Loading shop settings…</p> : state.error ? <div role="alert"><p>{state.error}</p><button onClick={reload} className="underline">Try again</button></div> : !state.profile ? <section><h2 className="text-xl font-bold">Shop settings</h2><p>You haven’t registered a shop yet.</p><Link className="text-green-700 underline" to="/sell">Create seller profile</Link></section> : <>
      <section className="border rounded-xl p-5"><h2 className="text-2xl font-bold">Shop settings</h2><p className="mt-3 font-semibold">{state.profile.displayName}</p>
        {state.profile.deletedAt ? <p className="mt-3">This shop is closed. Its listings are hidden, and order history is retained.</p> : <>
        <p>{state.profile.description}</p><p>{[state.profile.lga,state.profile.state,state.profile.country].filter(Boolean).join(', ')}</p><p className="mt-2">Verification: {verified ? 'Verified' : underReview ? 'Under review' : state.profile.verificationStatus === 'REJECTED' ? 'Changes requested' : 'Verification required'}</p>
        {state.profile.verificationNote && <p className="mt-3 bg-amber-50 p-3 rounded-lg">Reviewer message: {state.profile.verificationNote}</p>}<p className="text-sm text-gray-600 mt-3">{underReview ? 'Identity verification is under review. Shop details can be edited after the review is complete.' : verified ? 'Verified shop changes need administrator approval. Submit proposed details below.' : 'Your shop is not verified yet. You can edit its details directly.'}</p>
        {pending && <p className="mt-3 text-amber-800">A shop request is pending. You can view or cancel it below.</p>}
        {!mode && <div className="flex flex-wrap gap-4 mt-5"><button disabled={underReview || (verified && pending)} className="bg-green-700 text-white px-4 py-2 rounded-lg disabled:opacity-50" onClick={() => { setMode('edit'); setError(''); }}>{verified ? 'Request shop details edit' : 'Edit shop details'}</button><button disabled={pending} className="text-red-700 underline disabled:opacity-50" onClick={() => { setMode('delete'); setError(''); }}>Request shop deletion</button><Link to="/sell" className="text-green-700 underline py-2">Manage listings</Link><Link to="/sell/delivery" className="text-green-700 underline py-2">Delivery options & pricing</Link></div>}
        {mode === 'edit' && <div className="mt-6"><ShopDetailsForm profile={state.profile} requestMode={verified} onSubmit={save} onCancel={() => setMode('')} /></div>}
        {mode === 'delete' && <form className="mt-6 space-y-3" onSubmit={deleteRequest}><p>A reviewer must approve this request. Approval closes your shop and hides its listings; it does not delete your buyer account or order history.</p><label className="block">Reason for deletion<textarea required minLength={10} maxLength={2000} className="block border rounded-lg p-3 w-full mt-2" value={reason} onChange={(e) => setReason(e.target.value)} /></label><button disabled={busy} className="bg-red-700 text-white px-4 py-2 rounded-lg">Submit deletion request</button><button type="button" className="underline ml-4" onClick={() => setMode('')}>Cancel</button></form>}
        </>}
      </section>
      {!state.profile.deletedAt && <SellerVerification profileVersion={state.profile.updatedAt} onStatusChanged={reload}/> }
      <section className="mt-8"><h2 className="text-xl font-bold mb-4">Your shop requests</h2>{!state.requests.length && <p>No requests yet.</p>}<div className="space-y-4">{state.requests.map((request) => <article key={request.id} className="border rounded-xl p-4"><h3 className="font-semibold">{request.type === 'EDIT' ? 'Shop details edit' : 'Shop deletion'} · {request.status.toLowerCase()}</h3><p>{request.reason}</p>{request.proposedDetails && <p className="text-sm mt-2">Proposed shop: {request.proposedDetails.displayName} · {[request.proposedDetails.lga,request.proposedDetails.state,request.proposedDetails.country].join(', ')}</p>}{request.reviewNote && <p className="mt-2">Reviewer response: {request.reviewNote}</p>}{request.status === 'PENDING' && <button disabled={busy} onClick={() => cancel(request.id)} className="text-red-700 underline mt-3">Cancel request</button>}</article>)}</div></section>
    </>}
  </>;
}
export default function ProfileSettings() {
  const { user, loading } = useAuth();
  return <><main className="max-w-4xl mx-auto p-4 sm:p-8"><h1 className="text-3xl font-bold mb-6">Profile Settings</h1>{loading ? <p role="status">Checking your session…</p> : user ? <Settings key={user.id} /> : <p>Sign in to manage your account. <Link to="/login" state={{ from: '/profile' }} className="text-green-700 underline">Sign in</Link></p>}</main><Footer /></>;
}
