import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { scopedState, validateUpdate } from '../app/shop-policy.mjs';
const base = JSON.parse(readFileSync(new URL('../app/shop-seed.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const owner = base.users.find(u => u.id === 'owner');
const identity = { userId: 'test-owner', email: owner.email };
for (const id of ['masa', 'home-tazas-zorritos']) {
  const changed = scopedState(base, owner);
  const product = changed.products.find(p => p.id === id);
  product.price = 1000;
  product.stock = 7;
  product.images = ['assets/home/tazas-zorritos.jpeg', 'assets/masa.png', '/api/images/product-12345678-1234-1234-1234-123456789abc'];
  const saved = validateUpdate(base, changed, owner, identity);
  assert.equal(saved.products.find(p => p.id === id).price, 1000);
  assert.equal(saved.products.find(p => p.id === id).stock, 7);
}
for (const image of ['assets/../private', 'assets/home/../../private', 'https://example.com/image.jpg', 'assets/home/nested/image.jpg']) {
  const changed = scopedState(base, owner);
  changed.products[0].image = image;
  assert.throws(() => validateUpdate(base, changed, owner, identity), /Foto inválida/);
  const gallery = scopedState(base, owner);
  gallery.products[0].images = [image];
  assert.throws(() => validateUpdate(base, gallery, owner, identity), /Galería inválida/);
}
console.log('Price/stock saves pass for perfume and home products; unsafe image paths rejected.');
