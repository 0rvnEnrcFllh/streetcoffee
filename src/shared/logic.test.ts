import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS } from './seed';
import { computeCartTotals, computeItemPricing, formatRupiah, getDefaultSelectedOptions } from './pricing';
import {
  filterProducts,
  isProductSoldOut,
  isValidOrderTransition,
  maskPhoneNumber,
  validateCheckoutStep1,
} from './validation';

test('formatRupiah formats Indonesian Rupiah correctly', () => {
  assert.equal(formatRupiah(0), 'Rp0');
  assert.equal(formatRupiah(22000), 'Rp22.000');
  assert.equal(formatRupiah(92400), 'Rp92.400');
});

test('PRD pricing example matches exactly: 2x Kopi Susu Large+Boba + 1x Kentang + 10% Tax = Rp92.400', () => {
  const kopi = INITIAL_PRODUCTS.find((p) => p.slug === 'kopi-susu-street')!;
  const kentang = INITIAL_PRODUCTS.find((p) => p.slug === 'kentang-goreng-herb')!;

  const kopiPricing = computeItemPricing(kopi, {
    size: 'size-lrg',
    temp: 'temp-iced',
    sugar: 'sugar-50',
    ice: 'ice-normal',
    toppings: ['top-boba'],
  });
  assert.equal(kopiPricing.valid, true);
  assert.equal(kopiPricing.unitBasePrice, 27000);
  assert.equal(kopiPricing.unitAddonPrice, 6000);
  assert.equal(kopiPricing.unitTotalPrice, 33000);

  const kentangPricing = computeItemPricing(kentang, getDefaultSelectedOptions(kentang));
  assert.equal(kentangPricing.valid, true);
  assert.equal(kentangPricing.unitBasePrice, 18000);
  assert.equal(kentangPricing.unitAddonPrice, 0);

  const totals = computeCartTotals(
    [
      { unitBasePrice: kopiPricing.unitBasePrice, unitAddonPrice: kopiPricing.unitAddonPrice, qty: 2 },
      { unitBasePrice: kentangPricing.unitBasePrice, unitAddonPrice: kentangPricing.unitAddonPrice, qty: 1 },
    ],
    INITIAL_SETTINGS,
  );

  assert.equal(totals.subtotalMenu, 72000);
  assert.equal(totals.subtotalAddon, 12000);
  assert.equal(totals.taxAmount, 8400);
  assert.equal(totals.grandTotal, 92400);
  assert.equal(totals.totalQty, 3);
});

test('Hot temperature skips ice validation and omits ice from summary', () => {
  const kopi = INITIAL_PRODUCTS.find((p) => p.slug === 'kopi-susu-street')!;
  const hotPricing = computeItemPricing(kopi, {
    size: 'size-reg',
    temp: 'temp-hot',
    sugar: 'sugar-50',
    toppings: [],
  });
  assert.equal(hotPricing.valid, true);
  assert.equal(hotPricing.variantSummary.includes('Es'), false);
  assert.equal(hotPricing.variantSummary.includes('Hot'), true);
});

test('Sold-out product and sold-out topping are rejected', () => {
  const pain = INITIAL_PRODUCTS.find((p) => p.slug === 'pain-au-chocolat')!;
  assert.equal(isProductSoldOut(pain), true);
  const res = computeItemPricing(pain, getDefaultSelectedOptions(pain));
  assert.equal(res.valid, false);

  const kopi = INITIAL_PRODUCTS.find((p) => p.slug === 'kopi-susu-street')!;
  const oatRes = computeItemPricing(kopi, {
    size: 'size-reg',
    temp: 'temp-iced',
    sugar: 'sugar-100',
    ice: 'ice-normal',
    toppings: ['top-oat'],
  });
  assert.equal(oatRes.valid, false);
});

test('Catalog filtering combines category AND tags AND budget AND search, keeping sold-out items last', () => {
  const all = filterProducts(INITIAL_PRODUCTS, {
    category: 'Semua',
    tags: [],
    budget: null,
    query: '',
  });
  assert.equal(all.length, 8);
  assert.equal(all[all.length - 1].slug, 'pain-au-chocolat');

  const veganUnder20 = filterProducts(INITIAL_PRODUCTS, {
    category: 'Semua',
    tags: ['Vegan'],
    budget: 20000,
    query: '',
  });
  assert.deepEqual(
    veganUnder20.map((p) => p.slug),
    ['es-americano', 'kentang-goreng-herb'],
  );

  const emptySearch = filterProducts(INITIAL_PRODUCTS, {
    category: 'Kopi',
    tags: ['Pedas'],
    budget: null,
    query: '',
  });
  assert.equal(emptySearch.length, 0);
});

test('Checkout Step 1 validation enforces Indonesian phone and Dine-in table number', () => {
  const errs = validateCheckoutStep1({
    customerName: '',
    whatsapp: '0812',
    pickupMode: 'DINE_IN',
    tableNumber: '',
  });
  assert.equal(errs.customerName, 'Isi nama dulu ya, biar pesanan lo nggak ketuker.');
  assert.equal(errs.whatsapp, 'Nomornya belum pas. Contoh: 081234567890.');
  assert.equal(errs.tableNumber, 'Isi nomor meja. Cek angka yang ada di meja lo.');

  const ok = validateCheckoutStep1({
    customerName: 'Raka Pratama',
    whatsapp: '+6281234567890',
    pickupMode: 'PICKUP',
    tableNumber: '',
  });
  assert.deepEqual(ok, {});
  assert.equal(maskPhoneNumber('081234567890'), '0812****7890');
});

test('Order state machine permits valid transitions and blocks invalid ones', () => {
  assert.equal(isValidOrderTransition('PENDING_PAYMENT', 'RECEIVED'), true);
  assert.equal(isValidOrderTransition('RECEIVED', 'PREPARING'), true);
  assert.equal(isValidOrderTransition('PREPARING', 'READY'), true);
  assert.equal(isValidOrderTransition('READY', 'COMPLETED'), true);
  assert.equal(isValidOrderTransition('COMPLETED', 'PREPARING'), false);
  assert.equal(isValidOrderTransition('PENDING_PAYMENT', 'READY'), false);
});
