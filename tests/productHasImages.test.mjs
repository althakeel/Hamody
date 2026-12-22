import test from 'node:test';
import assert from 'node:assert/strict';
import { productHasRealImages, publishedForProductImages } from '../lib/productHasImages.js';

test('products without real images stay unpublished', () => {
  assert.equal(productHasRealImages({ images: [] }), false);
  assert.equal(productHasRealImages({ images: ['/placeholder.png'] }), false);
  assert.equal(productHasRealImages({ images: ['https://cdn.example.com/uploads/placeholder.png'] }), false);
  assert.equal(publishedForProductImages({ images: [] }, true), false);
});

test('products with a real image can stay published', () => {
  assert.equal(productHasRealImages({ images: ['https://cdn.example.com/products/oud.webp'] }), true);
  assert.equal(publishedForProductImages({ images: ['https://cdn.example.com/products/oud.webp'] }, true), true);
  assert.equal(publishedForProductImages({ images: ['https://cdn.example.com/products/oud.webp'] }, false), false);
});
