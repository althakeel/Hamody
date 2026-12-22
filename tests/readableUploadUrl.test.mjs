import test from 'node:test';
import assert from 'node:assert/strict';
import { readableUploadUrl } from '../lib/readableUploadUrl.js';
import { isReadableUploadKey } from '../lib/storage.js';

const truncated =
  'https://hamody-uploads.s3.ap-south-1.amazonaws.com/products/alghafa-24842-_5BGH-P0001_5D-_D8_A7';

test('private upload URLs without an extension still go through /api/media', () => {
  assert.equal(
    readableUploadUrl(truncated),
    '/api/media/products/alghafa-24842-_5BGH-P0001_5D-_D8_A7',
  );
  assert.equal(isReadableUploadKey('products/alghafa-24842-_5BGH-P0001_5D-_D8_A7'), true);
});

test('private upload URLs with image extensions still rewrite', () => {
  assert.equal(
    readableUploadUrl('https://hamody-uploads.s3.ap-south-1.amazonaws.com/products/oud.webp'),
    '/api/media/products/oud.webp',
  );
  assert.equal(isReadableUploadKey('products/oud.webp'), true);
});

test('non-image upload keys stay blocked', () => {
  assert.equal(
    readableUploadUrl('https://hamody-uploads.s3.ap-south-1.amazonaws.com/products/notes.txt'),
    'https://hamody-uploads.s3.ap-south-1.amazonaws.com/products/notes.txt',
  );
  assert.equal(isReadableUploadKey('products/notes.txt'), false);
});
