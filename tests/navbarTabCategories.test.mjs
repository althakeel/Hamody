import test from 'node:test';
import assert from 'node:assert/strict';
import { filterParentCategories, filterRootCategories } from '../lib/categoryNavigation.js';

const catalog = [
  { _id: 'electronics', name: 'Electronics', children: [{ _id: 'phones', name: 'Phones', parentId: 'electronics' }] },
  { _id: 'phones', name: 'Phones', parentId: 'electronics' },
  { _id: 'home-living', name: 'Home & Living', productCount: 12 },
  { _id: 'health', name: 'Health', productCount: 8 },
  { _id: 'empty-child', name: 'Hidden Child', parentId: 'electronics', productCount: 0 },
  { _id: 'inactive-root', name: 'Inactive Root', isActive: false, productCount: 4 },
];

test('navbar tab picker keeps childless top-level categories', () => {
  const roots = filterRootCategories(catalog).map((category) => category.name);
  assert.deepEqual(roots, ['Electronics', 'Health', 'Home & Living']);
});

test('parent category bar still requires subcategories', () => {
  const parents = filterParentCategories(catalog).map((category) => category.name);
  assert.deepEqual(parents, ['Electronics']);
});
