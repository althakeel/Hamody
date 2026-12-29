import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { getWaslahAutoShipEligibility } from '../lib/waslahAutoShipPolicy.js';
import { shouldRecordPurchaseOnCreate, recordPurchaseFromOrder } from '../lib/serverCustomerTracking.js';
import { canTrackMetaPurchaseOnOrderSuccess } from '../lib/orderConfirmationPolicy.js';
import { reserveOrderStockAtomically } from '../lib/orderStockReservation.js';
import { restockOrderInventory } from '../lib/orderStockRestock.js';
import { syncOrderToZohoInventory } from '../lib/zohoInventory.js';
import { syncOrderToZohoCrm } from '../lib/zohoCrm.js';
import { composeAddressStreetLine } from '../lib/addressLine.js';
import { matchesTestCustomer } from '../lib/testOrders.js';

test('automatic test orders match the fixed test customer details', () => {
  const contact = {
    name: ' Test ',
    email: 'Althakeel.com@gmail.com',
    phone: '501234567',
    street: composeAddressStreetLine({ buildingOrVilla: 'test', streetName: 'Test', apartmentOrFloor: 'TEST' }),
    district: 'test',
    state: 'Dubai',
  };

  assert.equal(matchesTestCustomer(contact), true);
  assert.equal(matchesTestCustomer({ ...contact, district: '' }), true);
  assert.equal(matchesTestCustomer({ ...contact, name: 'Someone Else' }), false);
  assert.equal(matchesTestCustomer({ ...contact, email: 'other@example.com' }), false);
  assert.equal(matchesTestCustomer({ ...contact, street: 'Villa 12, test' }), false);
  assert.equal(matchesTestCustomer({ ...contact, district: 'Jumeirah' }), false);
  assert.equal(matchesTestCustomer({ ...contact, street: '18 Maleha St', district: 'Industrial Area' }, { pickup: true }), true);
  assert.equal(matchesTestCustomer(null), false);
});

const testOrder = {
  _id: '507f1f77bcf86cd799439011',
  storeId: 'store-1',
  isTestOrder: true,
  status: 'ORDER_PLACED',
  paymentMethod: 'COD',
  orderItems: [{ productId: '507f1f77bcf86cd799439012', quantity: 2 }],
  waslah: { autoShipEnrolled: true, autoShipReadyAt: new Date() },
};

test('the order model keeps the test order flag', () => {
  assert.equal(new Order({ isTestOrder: true }).toObject().isTestOrder, true);
  assert.equal(new Order({}).isTestOrder, false);
});

test('test orders are never synced to Zoho, even when forced', async () => {
  for (const force of [false, true]) {
    assert.deepEqual(await syncOrderToZohoInventory(testOrder, { force }), { skipped: true, reason: 'test_order' });
    assert.deepEqual(await syncOrderToZohoCrm(testOrder, { force }), { skipped: true, reason: 'test_order' });
  }
});

test('test orders are never auto-shipped', () => {
  assert.deepEqual(getWaslahAutoShipEligibility(testOrder), {
    eligible: false,
    reason: 'test_order',
    terminal: true,
  });
});

test('test orders do not record purchase tracking', async () => {
  assert.equal(shouldRecordPurchaseOnCreate(testOrder, 'COD'), false);
  assert.equal(canTrackMetaPurchaseOnOrderSuccess(testOrder), false);
  assert.equal((await recordPurchaseFromOrder({ order: testOrder })).reason, 'test_order');
  assert.equal(canTrackMetaPurchaseOnOrderSuccess({ ...testOrder, isTestOrder: false }), true);
});

test('test orders do not touch inventory', async (t) => {
  t.mock.method(mongoose, 'startSession', async () => ({
    withTransaction: async (run) => run(),
    endSession: async () => {},
  }));
  t.mock.method(Order, 'findById', () => ({ session: () => ({ lean: async () => testOrder }) }));
  const update = t.mock.method(Order, 'updateOne', async () => ({ matchedCount: 1 }));
  const productRead = t.mock.method(Product, 'find', () => { throw new Error('stock touched'); });

  const reservation = await reserveOrderStockAtomically(testOrder._id, { markAutoShipReady: true });
  assert.equal(reservation.reserved, true);
  assert.equal(reservation.reservedProductCount, 0);
  assert.equal(update.mock.calls[0].arguments[1].$set['waslah.autoShipReadyAt'], undefined);

  const restock = await restockOrderInventory(testOrder);
  assert.equal(restock.restocked, false);
  assert.equal(restock.reason, 'test_order');
  assert.equal(productRead.mock.callCount(), 0);
});
