import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateShipping } from '../lib/shipping.js';

const setting = {
  enabled: true,
  freeShippingMin: 150,
  shippingOptions: [
    {
      id: 'standard',
      name: 'Standard Delivery',
      enabled: true,
      isDefault: true,
      shippingType: 'FLAT_RATE',
      flatRate: 15,
    },
  ],
};

test('orders below AED 150 pay the AED 15 standard delivery charge', () => {
  assert.equal(
    calculateShipping({
      cartItems: [{ price: 149, quantity: 1 }],
      shippingSetting: setting,
    }),
    15,
  );
});

test('orders of AED 150 or more get free standard delivery', () => {
  assert.equal(
    calculateShipping({
      cartItems: [{ price: 150, quantity: 1 }],
      shippingSetting: setting,
    }),
    0,
  );
  assert.equal(
    calculateShipping({
      cartItems: [{ price: 80, quantity: 2 }],
      shippingSetting: setting,
    }),
    0,
  );
});
