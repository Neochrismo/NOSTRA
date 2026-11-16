const labels = { KG: 'kg', GRAM: 'g', TONNE: 'tonne', BAG: 'bag', SACK: 'sack', BASKET: 'basket', BUNCH: 'bunch', CRATE: 'crate', PIECE: 'piece', LITRE: 'litre', BUNDLE: 'bundle' };
export function displayUnit(product) { return product.unit === 'OTHER' ? product.unitLabel?.trim() || 'unit' : labels[product.unit] || 'unit'; }
