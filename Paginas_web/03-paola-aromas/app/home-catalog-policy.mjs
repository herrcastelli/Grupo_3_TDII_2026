// One-time additive catalog import: preserve edits and intentional deletions.
export function addHomeCatalog(state, products) {
  if (state.homeCatalogVersion === 1) return false;
  const existing = new Set(state.products.map(product => product.id));
  for (const product of products) {
    if (!existing.has(product.id)) state.products.push(structuredClone(product));
  }
  state.homeCatalogVersion = 1;
  return true;
}
