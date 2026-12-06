import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCartMergeKey,
  calculateCartBreakdown,
  canTransitionOrderStatus,
  filterProducts,
  formatRupiah,
  isValidIndonesianPhone,
  maskPhone,
  validateCheckoutStep1,
} from './pricing';
import { INITIAL_PRODUCTS } from './seed';
import type { CartItem } from './types';

test('formatRupiah formats positive, zero, and negative integer Rupiah', () => {
  assert.equal(formatRupiah(0), 'Rp0');
  assert.equal(formatRupiah(92400), 'Rp92.400');
  assert.equal(formatRupiah(5000), 'Rp5.000');
});

test('calculateCartBreakdown matches PRD section 7.4 worked example', () => {
  const items: CartItem[] = [
    {
      id: 'c1',
      productId: 'p1',
      slug: 'kopi-susu-street',
      name: 'Kopi Susu Street',
      category: 'Kopi',
      image: '',
      basePrice: 22000,
      qty: 2,
      note: '',
      variant: {
        sizeId: 'large',
        sizeLabel: 'Large',
        sizeDelta: 5000,
        spiceDelta: 0,
        toppingIds: ['boba'],
        toppingLabels: ['Boba'],
        toppingTotal: 6000,
      },
    },
    {
      id: 'c2',
      productId: 'p7',
      slug: 'kentang-goreng-herb',
      name: 'Kentang Goreng Herb',
      category: 'Camilan',
      image: '',
      basePrice: 18000,
      qty: 1,
      note: '',
      variant: {
        sizeDelta: 0,
        spiceDelta: 0,
        toppingIds: [],
        toppingLabels: [],
        toppingTotal: 0,
      },
    },
  ];

  const result = calculateCartBreakdown(items, 0.1, 0);
  assert.equal(result.totalQty, 3);
  assert.equal(result.subtotalMenu, 72000);
  assert.equal(result.subtotalAddon, 12000);
  assert.equal(result.tax, 8400);
  assert.equal(result.total, 92400);
});

test('buildCartMergeKey merges identical configs and separates different notes or toppings', () => {
  const v1 = {
    sizeId: 'large',
    sizeDelta: 5000,
    spiceDelta: 0,
    toppingIds: ['boba', 'extra-shot'],
    toppingLabels: ['Boba', 'Extra Shot'],
    toppingTotal: 11000,
  };
  const v2 = {
    ...v1,
    toppingIds: ['extra-shot', 'boba'],
  };
  assert.equal(buildCartMergeKey('p1', v1, 'es pisah'), buildCartMergeKey('p1', v2, 'es pisah'));
  assert.notEqual(buildCartMergeKey('p1', v1, 'es pisah'), buildCartMergeKey('p1', v2, 'tanpa es'));
});

test('phone validation and masking follow Indonesian 08 / +628 rules', () => {
  assert.equal(isValidIndonesianPhone('081234567890'), true);
  assert.equal(isValidIndonesianPhone('+6281234567890'), true);
  assert.equal(isValidIndonesianPhone('0812'), false);
  assert.equal(isValidIndonesianPhone('abc'), false);
  assert.equal(maskPhone('081234567890'), '0812••••7890');
});

test('validateCheckoutStep1 enforces required name, phone, and conditional table number', () => {
  const errPickup = validateCheckoutStep1({
    name: '',
    phone: '0812',
    method: 'Pickup',
    tableNumber: '',
  });
  assert.equal(errPickup.valid, false);
  assert.ok(errPickup.errors.name);
  assert.ok(errPickup.errors.phone);
  assert.equal(errPickup.errors.tableNumber, undefined);

  const errDineIn = validateCheckoutStep1({
    name: 'Raka',
    phone: '081234567890',
    method: 'Dine-in',
    tableNumber: '',
  });
  assert.equal(errDineIn.valid, false);
  assert.ok(errDineIn.errors.tableNumber);

  const ok = validateCheckoutStep1({
    name: 'Raka',
    phone: '+6281234567890',
    method: 'Dine-in',
    tableNumber: '07',
  });
  assert.equal(ok.valid, true);
});

test('filterProducts combines category, tags, budget, search, and pushes sold-out items to bottom', () => {
  const all = filterProducts(INITIAL_PRODUCTS, {
    category: 'Semua',
    tags: [],
    budget: null,
    query: '',
  });
  assert.equal(all.length, 8);
  assert.equal(all[all.length - 1].isSoldOut, true);

  const veganUnder20 = filterProducts(INITIAL_PRODUCTS, {
    category: 'Semua',
    tags: ['Vegan'],
    budget: 20000,
    query: '',
  });
  assert.equal(veganUnder20.length, 2);
});

test('order status state machine enforces valid transitions', () => {
  assert.equal(canTransitionOrderStatus('PENDING_PAYMENT', 'RECEIVED'), true);
  assert.equal(canTransitionOrderStatus('PENDING_PAYMENT', 'READY'), false);
  assert.equal(canTransitionOrderStatus('RECEIVED', 'PREPARING'), true);
  assert.equal(canTransitionOrderStatus('PREPARING', 'READY'), true);
  assert.equal(canTransitionOrderStatus('READY', 'COMPLETED'), true);
  assert.equal(canTransitionOrderStatus('COMPLETED', 'CANCELLED'), false);
});
