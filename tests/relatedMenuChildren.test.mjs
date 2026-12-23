import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachRelatedMenuChildren,
  selectRelatedMenuChildren,
} from '../lib/categoryProductStats.js';

const categories = [
  { _id: 'home-living', name: 'Home & Living', parentId: null },
  { _id: 'kitchen-dining', name: 'Kitchen & Dining', parentId: null },
  { _id: 'drinkware', name: 'Drinkware', parentId: 'kitchen-dining' },
  { _id: 'furniture', name: 'Furniture', parentId: null },
  { _id: 'tools-garden', name: 'Tools & Garden', parentId: null },
  { _id: 'camping', name: 'Camping', parentId: 'camping-outdoor' },
  { _id: 'camping-outdoor', name: 'Camping & Outdoor', parentId: null },
];

const assignments = [
  ...Array.from({ length: 20 }, () => ['home-living', 'kitchen-dining', 'drinkware']),
  ...Array.from({ length: 10 }, () => ['home-living', 'furniture']),
  ...Array.from({ length: 10 }, () => ['home-living', 'tools-garden']),
  ...Array.from({ length: 20 }, () => ['tools-garden']),
  ...Array.from({ length: 4 }, () => ['kitchen-dining']),
  ...Array.from({ length: 30 }, () => ['camping-outdoor', 'camping']),
];

test('childless categories get related top-level menu children', () => {
  const related = selectRelatedMenuChildren(categories, assignments);
  assert.deepEqual(related.get('home-living'), ['kitchen-dining', 'furniture']);
  assert.equal(related.has('kitchen-dining'), false);
  assert.equal(related.has('camping-outdoor'), false);
});

test('related children keep a department real subcategories', () => {
  const related = selectRelatedMenuChildren(categories, assignments);
  const withChildren = categories.map((category) => ({
    ...category,
    children: categories.filter((child) => child.parentId === category._id),
  }));
  const attached = attachRelatedMenuChildren(withChildren, related);
  const home = attached.find((category) => category._id === 'home-living');
  assert.deepEqual(home.children.map((child) => child._id), ['kitchen-dining', 'furniture']);
  assert.deepEqual(home.children[0].children.map((child) => child._id), ['drinkware']);
});
