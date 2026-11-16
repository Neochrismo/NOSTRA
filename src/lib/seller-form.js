export function validateSellerProfile(profile) {
  const errors = {};
  if ((profile.name || '').trim().length < 2) errors.name = 'Enter your full name.';
  if ((profile.displayName || '').trim().length < 2) errors.displayName = 'Enter your seller or business name.';
  if (!(profile.description || '').trim()) errors.description = 'Describe your farm or business.';
  if (!/^[A-Za-z]{2}$/.test((profile.country || '').trim())) errors.country = 'Enter a two-letter country code, for example NG.';
  if (!(profile.state || '').trim()) errors.state = 'Enter your state or region.';
  if (!(profile.lga || '').trim()) errors.lga = 'Enter your LGA or locality.';
  if (!['INDIVIDUAL', 'BUSINESS'].includes(profile.kind)) errors.kind = 'Choose a seller type.';
  return errors;
}
export const chooseCategory = (previous, categoryId) => ({ ...previous, categoryId, subcategoryId: '', catalogueProductId: '', customProductName: '', title: '', description: '' });
export const chooseSubcategory = (previous, subcategoryId) => ({ ...previous, subcategoryId, catalogueProductId: '', customProductName: '', title: '', description: '' });
export function listingPayload(listing, status) {
  const { catalogueProductId, customProductName, ...details } = listing;
  return { ...details, status,
    ...(catalogueProductId === '__custom__' ? { customProductName } : { catalogueProductId }),
    images: [],
  };
}
