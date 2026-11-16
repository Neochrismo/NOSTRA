import { listDeviceDrafts, loadDraft } from '../lib/camera-store';
import ListingEditor from './ListingEditor';
import { displayUnit } from '../lib/product-unit';
import { validateSellerProfile } from '../lib/seller-form';
import { useEffect, useState, useId, useRef, cloneElement } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { sellerRequest } from '../lib/seller-api';
import Footer from '../components/Footer';

const inputStyle = 'w-full rounded-lg border border-gray-300 px-3 py-2 bg-white';
const buttonStyle = 'rounded-lg bg-green-700 text-white px-4 py-2 disabled:opacity-50';
const blankProfile = { name: '', kind: 'INDIVIDUAL', displayName: '', description: '', country: 'NG', state: '', lga: '' };

function Field({ label, error, children }) {
  const id = useId();
  return <label className="block text-sm font-medium text-gray-700"><span className="block mb-1">{label}</span>
    {cloneElement(children, { id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })}
    {error && <span id={`${id}-error`} role="alert" className="block text-red-600 text-sm mt-1">{error}</span>}
  </label>;
}

function SellerDashboard() {
  const { refreshUser, user } = useAuth();

  const [state, setState] = useState({ loading: true, profile: null, listings: [], pagination: null, error: '' });
  const [profile, setProfile] = useState(() => ({ ...blankProfile, name: user.name || '' }));
  const [profileErrors, setProfileErrors] = useState({});
  const [editingOffer, setEditingOffer] = useState(null);
  const [newSeed, setNewSeed] = useState(null);
  const [editVersion, setEditVersion] = useState(0);
  const [activeDraftId, setActiveDraftId] = useState(null);
  const [deviceDrafts, setDeviceDrafts] = useState([]);
  const refreshDeviceDrafts = () => listDeviceDrafts(user.id).then(setDeviceDrafts).catch(() => {});
  useEffect(() => { let active = true; listDeviceDrafts(user.id).then((rows) => { if (active) setDeviceDrafts(rows); }).catch(() => {}); return () => { active = false; }; }, [user.id]);
  const editorRef = useRef(null);
  const editListing = (offer) => {
    setNewSeed(null);
    setEditVersion((n) => n + 1);
    void refreshDeviceDrafts();
    setEditingOffer(offer);
    requestAnimationFrame(() => { editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); editorRef.current?.focus({ preventScroll: true }); });
  };
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const checkingProfile = useRef(false);
  const [refreshingProfile, setRefreshingProfile] = useState(false);
  const refreshSellerProfile = async () => {
    if(checkingProfile.current)return;
    checkingProfile.current=true;setRefreshingProfile(true);
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),10000);
    try {
      const result=await sellerRequest('/profile',{signal:controller.signal});
      setState(previous=>({...previous,profile:result.data.profile}));
    } catch(error) { report(error.name==='AbortError'?new Error('Checking verification took too long. Reconnect and try again.'):error); }
    finally { clearTimeout(timeout);checkingProfile.current=false;setRefreshingProfile(false); }
  };
  const profileRefresh = useRef(refreshSellerProfile);
  useEffect(()=>{profileRefresh.current=refreshSellerProfile;});
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden)void profileRefresh.current();};
    window.addEventListener('focus',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
    return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[]);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const response = await sellerRequest('/profile', { signal: controller.signal });
      const profile = response.data.profile;
      if (profile && !controller.signal.aborted) setProfile({ name: profile.name || '', kind: profile.kind, displayName: profile.displayName, description: profile.description || '', country: profile.country, state: profile.state || '', lga: profile.lga || '' });
      const offers = profile && !profile.deletedAt && !Object.keys(validateSellerProfile(profile)).length ? await sellerRequest('/products', { signal: controller.signal }) : { data: [], pagination: null };
      if (!controller.signal.aborted) setState({ loading: false, profile, listings: offers.data, pagination: offers.pagination, error: '' });
    };
    load().catch((error) => { if (!controller.signal.aborted) setState({ loading: false, profile: null, listings: [], pagination: null, error: error.status === 401 ? 'Your session has expired. Please sign in again.' : error.message }); });
    return () => controller.abort();
  }, [attempt]);
  const report = (error) => { setIsError(true); setMessage(error.status === 401 ? 'Your session has expired. Please sign in again.' : error.message); };
  const onboard = async (event) => {
    event.preventDefault(); if (busy) return;
    const errors = validateSellerProfile(profile);
    setProfileErrors(errors);
    if (Object.keys(errors).length) { report(new Error('Complete all required seller details before continuing.')); return; }
    setBusy(true); setMessage(''); setIsError(false);
    try {
      const result = await sellerRequest('/profile', { method: state.profile ? 'PATCH' : 'POST', body: profile });
      setState({ loading: false, profile: result.data.profile, listings: [], pagination: { page: 1, hasNextPage: false }, error: '' });
      setMessage('Your seller profile is ready. You can now create a listing.');
      await refreshUser();
    } catch (error) {
      if (error.details?.length) setProfileErrors(Object.fromEntries(error.details.map((d) => [d.field, d.message])));
      report(error);
    }
    finally { setBusy(false); }
  };
  const loadPage = async (page) => {
    const result = await sellerRequest(`/products?page=${page}`);
    setState((prev) => ({ ...prev, listings: result.data, pagination: result.pagination }));
  };
  const changeStatus = async (offer, status) => {
    if (busy) return; setBusy(true); setMessage(''); setIsError(false);
    try {
      const response = await sellerRequest(`/products/${offer.id}/status`, { method: 'PATCH', body: { status } });
      setState((prev) => ({ ...prev, listings: prev.listings.map((p) => p.id === offer.id ? { ...p, ...response.data } : p) }));
      setMessage(status === 'ACTIVE' ? 'Listing sent for approval. It will be published after approval.' : status === 'ARCHIVED' ? 'Listing archived and hidden from buyers.' : 'Listing returned to draft.');
    } catch (error) { report(error); }
    finally { setBusy(false); }
  };
  const setProfileField = (e) => {
    setProfile({ ...profile, [e.target.name]: e.target.value });
    setProfileErrors((previous) => ({ ...previous, [e.target.name]: '' }));
  };
  if (state.loading) return <p role="status">Loading seller workspace…</p>;
  if (state.error) return <div role="alert"><p>{state.error}</p><button className="underline mr-4" onClick={() => { setState((s) => ({ ...s, loading: true })); setAttempt((n) => n + 1); }}>Try again</button><Link to="/login" state={{ from: '/sell' }}>Sign in</Link></div>;
  const needsProfile = !state.profile || Object.keys(validateSellerProfile(state.profile)).length > 0;
  if (state.profile?.deletedAt) return <section><h2 className="text-xl font-bold">Your shop is closed</h2><p>Your buyer account and order history remain available.</p><Link to="/profile" className="text-green-700 underline">Open Profile Settings</Link></section>;
  if (state.profile && needsProfile) return <section><p>Complete your shop details in Profile Settings before listing products.</p><Link to="/profile" className="text-green-700 underline">Complete shop details</Link></section>;
  return <>
    {message && <p role={isError ? "alert" : "status"} className={`border p-4 rounded-xl my-5 ${isError ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50"}`}>{message}</p>}
    {needsProfile ? <section className="max-w-2xl"><h2 className="text-2xl font-bold mb-3">{state.profile ? "Complete your seller profile" : "Create your seller profile"}</h2><p className="text-gray-600 mb-6">You can sell as an individual or a business, and continue buying with the same account.</p>
      <form onSubmit={onboard} noValidate className="space-y-4">
        <p className="text-sm text-gray-600">All fields below are required.</p>
        <Field label="Your full name *" error={profileErrors.name}><input className={inputStyle} name="name" minLength={2} maxLength={100} required autoComplete="name" value={profile.name} onChange={setProfileField} /></Field>
        <Field label="Seller type *" error={profileErrors.kind}><select required className={inputStyle} name="kind" value={profile.kind} onChange={setProfileField}><option value="INDIVIDUAL">Individual</option><option value="BUSINESS">Business</option></select></Field>
        <Field label="Seller or business name *" error={profileErrors.displayName}><input className={inputStyle} name="displayName" minLength={2} maxLength={100} required value={profile.displayName} onChange={setProfileField} /></Field>
        <Field label="About your farm or business *" error={profileErrors.description}><textarea required className={inputStyle} name="description" maxLength={2000} value={profile.description} onChange={setProfileField} /></Field>
        <div className="grid sm:grid-cols-3 gap-4">{[['country','Country code (e.g. NG)'],['state','State / region'],['lga','LGA / locality']].map(([name,label]) => <Field key={name} label={`${label} *`} error={profileErrors[name]}><input className={inputStyle} name={name} required maxLength={name === 'country' ? 2 : 100} value={profile[name]} onChange={setProfileField} /></Field>)}</div>
        <button disabled={busy} className={buttonStyle}>{busy ? 'Saving profile…' : state.profile ? 'Save required details' : 'Create seller profile'}</button>
      </form></section> : <>
      <div className="mb-8 p-5 rounded-xl bg-green-50"><h2 className="text-xl font-bold">{state.profile.displayName}</h2><p>{state.profile.kind === 'BUSINESS' ? 'Business seller' : 'Individual seller'} · {state.profile.country}</p><p className="text-sm text-gray-600">Identity verification: {state.profile.verificationStatus.toLowerCase()}</p><Link to="/profile" className="inline-block mt-3 underline text-green-700">Manage shop in Profile Settings</Link>{state.profile.verificationStatus !== 'VERIFIED' && <p className="mt-3 text-sm text-amber-900">You can prepare drafts now. Complete identity verification in Profile Settings before submitting listings for approval.</p>}</div>
      {deviceDrafts.some((d) => d.clientDraftId !== activeDraftId) && <aside className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4"><h2 className="font-semibold">Unfinished drafts on this device</h2><p className="text-sm mt-1">These drafts may include captures that have not uploaded yet.</p><div className="flex flex-wrap gap-3 mt-3">{deviceDrafts.filter((d) => d.clientDraftId !== activeDraftId).map((d) => <button key={d.clientDraftId} className="underline text-green-800" onClick={async () => { try { const latest = await loadDraft(d.key); if (!latest) return; setEditingOffer(null); setNewSeed({ ...latest, key: `${user.id}:new` }); } catch (error) { report(error); } }}>{d.fields?.title || 'Untitled product'} — Continue draft</button>)}</div></aside>}
      <section ref={editorRef} id="listing-editor" tabIndex={-1} className="scroll-mt-24 outline-none">
      <ListingEditor key={editingOffer ? `${editingOffer.id}:${editVersion}` : newSeed?.clientDraftId || 'new'} userId={user.id} profile={state.profile} onRefreshProfile={refreshSellerProfile} refreshingProfile={refreshingProfile} initial={editingOffer} seed={editingOffer ? null : newSeed} onDraftId={setActiveDraftId} onNew={(seed) => { setEditingOffer(null); setNewSeed(seed); void refreshDeviceDrafts(); }} onCancel={() => setEditingOffer(null)} onSaved={async ({ published }) => { await loadPage(1); await refreshDeviceDrafts(); void published; }} />
      </section>
      <section className="mt-12"><h2 className="text-2xl font-bold mb-5">Your listings</h2>
        {!state.listings.length && <p>You haven’t created any listings yet.</p>}
        <div className="grid md:grid-cols-2 gap-4">{state.listings.map((offer) => <article key={offer.id} className="border rounded-xl p-5"><h3 className="font-bold">{offer.title}</h3>{offer.catalogueProduct?.subcategory && <p className="text-sm text-gray-500">{offer.catalogueProduct.subcategory.category.name} / {offer.catalogueProduct.subcategory.name} / {offer.catalogueProduct.name}</p>}<p className="text-green-700">{offer.currency} {offer.price} / {displayUnit(offer)}</p><p className="text-gray-600 my-2">{offer.description}</p><p>Stock: {offer.stockQuantity} {displayUnit(offer)} · {offer.status === "ACTIVE" && !offer.mediaReady ? "needs live captures before it can appear to buyers" : offer.reviewStatus === 'PENDING' ? 'awaiting approval' : offer.reviewStatus === 'CHANGES_REQUESTED' ? 'changes requested' : offer.reviewStatus === 'SUSPENDED' ? 'suspended by administrator' : offer.status.toLowerCase()}</p>{offer.reviewNote && <p className="my-3 bg-amber-50 rounded-lg p-3">Reviewer message: {offer.reviewNote}</p>}<p>Minimum order: {offer.minOrderQuantity} {displayUnit(offer)}</p><p>{[offer.originLga, offer.originState, offer.originCountry].filter(Boolean).join(", ")}</p>{offer.grade && <p>{offer.grade}</p>}
          <Link className="text-green-800 underline font-semibold inline-block mt-2 mr-5" to={`/sell/listings/${offer.id}`}>Preview your listing</Link>
          {offer.catalogueProduct?.slug && <Link className="text-green-700 underline inline-block mt-2" to={`/products/${offer.catalogueProduct.slug}`}>View public catalogue (published offers)</Link>}
          <div className="flex flex-wrap gap-3 mt-4"><button className={buttonStyle} disabled={offer.reviewStatus === "SUSPENDED"} onClick={() => editListing(offer)}>Edit listing & live captures</button>{offer.status !== 'ACTIVE' && !['PENDING','SUSPENDED'].includes(offer.reviewStatus) && <button className={buttonStyle} disabled={busy} onClick={() => editListing(offer)}>Review captures & submit</button>}{offer.status === 'ACTIVE' && <button className={buttonStyle} disabled={busy} onClick={() => changeStatus(offer,'DRAFT')}>Return to draft</button>}{offer.status !== 'ARCHIVED' && <button className="underline disabled:opacity-50" disabled={busy} onClick={() => changeStatus(offer,'ARCHIVED')}>Archive</button>}</div>
        </article>)}</div>
        {state.pagination && (state.pagination.page > 1 || state.pagination.hasNextPage) && <nav className="flex gap-4 mt-6" aria-label="Your listing pages"><button disabled={busy || state.pagination.page === 1} onClick={async () => { setBusy(true); try { await loadPage(state.pagination.page - 1); } catch (e) { report(e); } finally { setBusy(false); } }}>Previous</button><span>Page {state.pagination.page}</span><button disabled={busy || !state.pagination.hasNextPage} onClick={async () => { setBusy(true); try { await loadPage(state.pagination.page + 1); } catch (e) { report(e); } finally { setBusy(false); } }}>Next</button></nav>}
      </section>
    </>}
  </>;
}
export default function SellerPage() {
  const { user, loading } = useAuth();
  return <><main className="max-w-7xl mx-auto p-4 sm:p-8"><h1 className="text-3xl font-bold mb-6">Seller registration & listings</h1><Link to="/seller" className="inline-block mb-6 mr-4 bg-green-950 text-white rounded-lg px-4 py-3">Seller dashboard</Link><Link to="/sell/orders" className="inline-block mb-6 bg-green-800 text-white rounded-lg px-4 py-3">Manage seller orders</Link><Link to="/sell/delivery" className="inline-block mb-6 ml-4 border border-green-800 text-green-800 rounded-lg px-4 py-3">Delivery options & pricing</Link>
    {loading ? <p role="status">Checking your session…</p> : !user ? <div><p>Sign in to create your seller profile and list products.</p><Link className="inline-block mt-4 text-green-700 underline mr-5" to="/login" state={{ from: '/sell' }}>Sign in</Link><Link className="text-green-700 underline" to="/signup">Create an account</Link></div> : <SellerDashboard key={user.id} />}
  </main><Footer /></>;
}
