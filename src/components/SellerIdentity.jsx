export default function SellerIdentity({ seller }) {
  const count = Number(seller?.ratingCount || 0);
  const rating = Number(seller?.ratingAvg);
  return <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600">
    <span>Sold by <span className="font-medium text-stone-800">{seller?.displayName || 'Seller'}</span></span>
    <span aria-hidden="true">·</span>
    {seller?.verificationStatus === 'VERIFIED' && <><span className="text-green-800 text-xs">Verified seller</span><span aria-hidden="true">·</span></>}
    {count > 0 && Number.isFinite(rating) ? <span aria-label={`${rating.toFixed(1)} out of 5 from ${count} reviews`}><span aria-hidden="true" className="text-amber-600">★ </span>{rating.toFixed(1)} <span className="text-stone-500">({count} {count === 1 ? 'review' : 'reviews'})</span></span> : <span className="text-stone-500">No reviews yet</span>}
  </p>;
}
