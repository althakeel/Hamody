import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeAttribution,
  readAttributionFromEnvironment,
  attributionToOrderFields,
} from '../lib/orderAttributionCapture.js';
import {
  getOrderTrafficSourceDisplay,
  getOrderTrafficSourceKey,
} from '../lib/orderAttributionDisplay.js';
import { attributionFromBehaviorEvents } from '../lib/resolveOrderAttribution.js';

test('stores a Google referrer when the landing URL has no campaign tags', () => {
  const captured = readAttributionFromEnvironment({
    search: '',
    referrer: 'https://www.google.com/',
    host: 'www.hamody.com',
    href: 'https://www.hamody.com/product/porodo-aerodesk-cooling-laptop-stand',
  });

  assert.equal(captured.source, 'google');
  assert.equal(captured.medium, 'organic');
  assert.deepEqual(attributionToOrderFields(captured).utmSource, 'google');
});

test('keeps a stored TikTok campaign when a later page has no source', () => {
  const stored = readAttributionFromEnvironment({
    search: '?utm_source=tiktok&utm_medium=paid&utm_campaign=BUKHOOR%20BURNER&ttclid=abc',
    referrer: '',
    host: 'www.hamody.com',
  });
  const merged = mergeAttribution(stored, null);
  assert.equal(merged.source, 'tiktok');
  assert.equal(merged.campaign, 'BUKHOOR BURNER');
});

test('labels TikTok, ChatGPT, Meta, and recovered Google orders accurately', () => {
  assert.deepEqual(
    getOrderTrafficSourceDisplay({
      attribution: {
        utmSource: 'tiktok',
        utmMedium: 'paid',
        utmCampaign: 'BUKHOOR BURNER',
      },
    }),
    {
      label: 'TikTok',
      detail: 'Paid · BUKHOOR BURNER',
      className: 'bg-slate-900 text-white',
      title: 'Source: tiktok\nMedium: paid\nCampaign: BUKHOOR BURNER',
    },
  );

  assert.equal(
    getOrderTrafficSourceDisplay({
      attribution: { utmSource: 'chatgpt.com', utmMedium: 'none', utmReferrer: 'direct' },
    }).label,
    'ChatGPT',
  );

  assert.equal(
    getOrderTrafficSourceKey({
      attribution: { utmSource: 'meta', utmMedium: 'social', utmReferrer: 'direct' },
    }),
    'META',
  );
  assert.equal(
    getOrderTrafficSourceDisplay({
      attribution: { utmSource: 'meta', utmMedium: 'social' },
    }).detail,
    'Social',
  );

  const recovered = attributionFromBehaviorEvents([
    {
      createdAt: '2026-12-11T21:00:00.000Z',
      context: {
        pagePath: '/product/porodo-aerodesk-cooling-laptop-stand',
        metadata: { referrer: 'https://www.google.com/' },
      },
    },
  ]);
  assert.equal(getOrderTrafficSourceKey({ attribution: recovered }), 'GOOGLE');
  assert.equal(getOrderTrafficSourceDisplay({ attribution: recovered }).detail, 'Organic');
});

test('keeps Direct only when no source or external referrer exists', () => {
  assert.equal(getOrderTrafficSourceKey({ attribution: {} }), 'DIRECT');
  assert.equal(
    attributionFromBehaviorEvents([
      {
        createdAt: '2026-12-24T05:20:00.000Z',
        context: {
          pagePath: '/product/aero-a5-teen-foldable-kick-scooter-with-light-up-wheels-pink',
          metadata: { referrer: null, entryUrl: 'https://www.hamody.com/product/aero-a5-teen-foldable-kick-scooter-with-light-up-wheels-pink' },
        },
      },
    ]),
    null,
  );
});
