import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { addHomeCatalog } from '../app/home-catalog-policy.mjs';
const products = JSON.parse(readFileSync(new URL('../app/home-catalog.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
assert.equal(products.length, 14);
assert.equal(new Set(products.map(p => p.id)).size, 14);
for (const p of products) {
  assert.ok(existsSync(new URL('../public/' + p.image, import.meta.url)));
  assert.ok(['Regalería', 'Decoración'].includes(p.categories[0]));
  assert.equal(p.price, null);
  assert.equal(p.stock, null);
}
const edited = { ...products[0], name: 'Nombre elegido por Paola', price: 5000, stock: 3 };
const state = { products: [edited, { id: 'original', price: 14000, stock: 2 }], sales: [{ id: 'existing-sale' }], settings: { shipping: 3000 } };
const original = structuredClone(state);
assert.equal(addHomeCatalog(state, products), true);
assert.equal(state.products.length, 15);
assert.deepEqual(state.products[0], original.products[0]);
assert.deepEqual(state.products[1], original.products[1]);
assert.deepEqual(state.sales, original.sales);
assert.deepEqual(state.settings, original.settings);
state.products = state.products.filter(p => p.id !== products[1].id);
assert.equal(addHomeCatalog(state, products), false);
assert.equal(state.products.some(p => p.id === products[1].id), false);
console.log('14 images verified; additive import preserves existing data, edits and deletions.');
