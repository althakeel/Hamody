import test from 'node:test';
import assert from 'node:assert/strict';
import {
  brandsBannerNameSearchRegex,
  normalizeBrandsBannerProductName,
  resolveBrandsBannerSelection,
} from '../lib/brandsBannerCatalog.js';

const live = (overrides) => ({
  published: true,
  inStock: true,
  stockQuantity: 4,
  images: ['https://cdn.example.com/live.webp'],
  ...overrides,
});

test('keeps published homepage picks in the saved order', () => {
  const first = live({ _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', name: 'Mini Portable Electric Bakhoor Burner', sku: 'NF-1' });
  const second = live({ _id: 'bbbbbbbbbbbbbbbbbbbbbbbb', name: 'Green Lion Mini Bakhour Lite Incense Burner', sku: 'GL-2' });
  const resolved = resolveBrandsBannerSelection(
    [second._id, first._id],
    [first, second],
    [],
  );
  assert.deepEqual(resolved.map((product) => product._id), [second._id, first._id]);
});

test('replaces an unpublished homepage pick with the live product of the same name', () => {
  const draft = {
    _id: 'cccccccccccccccccccccccc',
    name: 'Green Lion DIWAN BakhourÂ Burner',
    sku: 'GNDIWBAKHBK',
    published: false,
    inStock: true,
    stockQuantity: 5,
    images: [],
  };
  const published = live({
    _id: 'dddddddddddddddddddddddd',
    name: 'Green Lion DIWAN Bakhour Burner',
    sku: 'GNEMBRBKRGN',
  });
  const resolved = resolveBrandsBannerSelection([draft._id], [draft], [published]);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0]._id, published._id);
});

test('replaces an unpublished homepage pick with the live product of the same SKU', () => {
  const draft = {
    _id: 'eeeeeeeeeeeeeeeeeeeeeeee',
    name: 'Draft burner',
    sku: 'GN-POCKET',
    published: false,
    inStock: true,
    stockQuantity: 2,
    images: [],
  };
  const published = live({
    _id: 'ffffffffffffffffffffffff',
    name: 'Live burner',
    sku: 'GN-POCKET',
  });
  const resolved = resolveBrandsBannerSelection([draft._id], [draft], [published]);
  assert.equal(resolved[0]._id, published._id);
});

test('skips an unpublished homepage pick when no live replacement exists', () => {
  const draft = {
    _id: '111111111111111111111111',
    name: 'Green Lion Ember Bakhour Burner',
    sku: 'GNEMBRBKRBK',
    published: false,
    inStock: true,
    stockQuantity: 5,
    images: [],
  };
  assert.deepEqual(resolveBrandsBannerSelection([draft._id], [draft], []), []);
});

test('normalizes mojibake product names for homepage matching', () => {
  assert.equal(
    normalizeBrandsBannerProductName('Green Lion DIWAN BakhourÂ Burner'),
    'green lion diwan bakhour burner',
  );
  const regex = brandsBannerNameSearchRegex('Green Lion Pocket Bakhour Incense Burner');
  assert.equal(regex.test('Green Lion Pocket Bakhour Incense Burner'), true);
});
