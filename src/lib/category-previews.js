export const CATEGORY_PREVIEW_LIMIT=3;

export function categoryPreviews(category,products){
 return category.subcategories.map(subcategory=>{
  const matches=products.filter(product=>product.categorySlug===category.slug&&product.subcategorySlug===subcategory.slug).sort((a,b)=>a.name.localeCompare(b.name));
  return {subcategory,total:matches.length,products:matches.slice(0,CATEGORY_PREVIEW_LIMIT)};
 });
}
