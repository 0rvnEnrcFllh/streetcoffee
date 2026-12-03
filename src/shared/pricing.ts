import type { OutletSettings, Product, SelectedOptions } from './types';

export function formatRupiah(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  return `${sign}Rp${abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function getDefaultSelectedOptions(product: Product): SelectedOptions {
  const selected: SelectedOptions = { toppings: [] };

  for (const group of product.optionGroups) {
    if (group.key === 'topping') {
      continue;
    }
    const defaultChoice =
      group.choices.find((c) => c.id === group.defaultChoiceId && c.available) ??
      group.choices.find((c) => c.available);

    if (defaultChoice) {
      if (group.key === 'size') selected.size = defaultChoice.id;
      if (group.key === 'temp') selected.temp = defaultChoice.id;
      if (group.key === 'sugar') selected.sugar = defaultChoice.id;
      if (group.key === 'ice') selected.ice = defaultChoice.id;
      if (group.key === 'spice') selected.spice = defaultChoice.id;
    }
  }

  return selected;
}

export interface ItemPricingResult {
  unitBasePrice: number;
  unitAddonPrice: number;
  unitTotalPrice: number;
  variantSummary: string;
  valid: boolean;
  error?: string;
}

export function computeItemPricing(
  product: Product,
  selected: SelectedOptions,
): ItemPricingResult {
  if (!product.available) {
    return {
      unitBasePrice: product.basePrice,
      unitAddonPrice: 0,
      unitTotalPrice: product.basePrice,
      variantSummary: '',
      valid: false,
      error: `Yah, ${product.name} baru aja habis. Hapus atau ganti menu buat lanjut.`,
    };
  }

  let unitBasePrice = product.basePrice;
  let unitAddonPrice = 0;
  const summaryParts: string[] = [];

  // Determine temperature first if product has a temp group
  const tempGroup = product.optionGroups.find((g) => g.key === 'temp');
  let selectedTempLabel: string | undefined;
  if (tempGroup) {
    const chosenTemp = tempGroup.choices.find((c) => c.id === selected.temp);
    if (!chosenTemp || !chosenTemp.available) {
      return {
        unitBasePrice: product.basePrice,
        unitAddonPrice: 0,
        unitTotalPrice: product.basePrice,
        variantSummary: '',
        valid: false,
        error: `Pilihan ${tempGroup.label} untuk ${product.name} belum lengkap atau habis.`,
      };
    }
    selectedTempLabel = chosenTemp.label;
  }

  for (const group of product.optionGroups) {
    if (group.showOnlyWhenTemp && selectedTempLabel !== group.showOnlyWhenTemp) {
      continue;
    }

    if (group.key === 'topping') {
      const pickedIds = Array.isArray(selected.toppings) ? selected.toppings : [];
      if (pickedIds.length > group.maxSelect) {
        return {
          unitBasePrice: product.basePrice,
          unitAddonPrice: 0,
          unitTotalPrice: product.basePrice,
          variantSummary: '',
          valid: false,
          error: `Maksimal ${group.maxSelect} topping untuk ${product.name}.`,
        };
      }
      for (const tid of pickedIds) {
        const choice = group.choices.find((c) => c.id === tid);
        if (!choice || !choice.available) {
          return {
            unitBasePrice: product.basePrice,
            unitAddonPrice: 0,
            unitTotalPrice: product.basePrice,
            variantSummary: '',
            valid: false,
            error: `Topping pilihan di ${product.name} sedang habis. Silakan ubah varian.`,
          };
        }
        unitAddonPrice += choice.delta;
        summaryParts.push(choice.label);
      }
      continue;
    }

    const pickedId =
      group.key === 'size'
        ? selected.size
        : group.key === 'temp'
          ? selected.temp
          : group.key === 'sugar'
            ? selected.sugar
            : group.key === 'ice'
              ? selected.ice
              : selected.spice;

    const choice = group.choices.find((c) => c.id === pickedId);
    if (group.required && (!choice || !choice.available)) {
      return {
        unitBasePrice: product.basePrice,
        unitAddonPrice: 0,
        unitTotalPrice: product.basePrice,
        variantSummary: '',
        valid: false,
        error: `Pilihan ${group.label} untuk ${product.name} tidak tersedia.`,
      };
    }

    if (choice) {
      unitBasePrice += choice.delta;
      if (group.key === 'sugar') {
        summaryParts.push(`${choice.label} gula`);
      } else if (group.key === 'ice') {
        summaryParts.push(`Es ${choice.label}`);
      } else {
        summaryParts.push(choice.label);
      }
    }
  }

  return {
    unitBasePrice,
    unitAddonPrice,
    unitTotalPrice: unitBasePrice + unitAddonPrice,
    variantSummary: summaryParts.join(' · '),
    valid: true,
  };
}

export interface CartTotals {
  subtotalMenu: number;
  subtotalAddon: number;
  serviceFee: number;
  taxAmount: number;
  grandTotal: number;
  totalQty: number;
}

export function computeCartTotals(
  items: Array<{ unitBasePrice: number; unitAddonPrice: number; qty: number }>,
  settings: Pick<OutletSettings, 'taxRatePercent' | 'serviceFee'>,
): CartTotals {
  let subtotalMenu = 0;
  let subtotalAddon = 0;
  let totalQty = 0;

  for (const item of items) {
    const q = Math.max(0, Math.floor(item.qty));
    subtotalMenu += Math.round(item.unitBasePrice) * q;
    subtotalAddon += Math.round(item.unitAddonPrice) * q;
    totalQty += q;
  }

  const serviceFee = totalQty > 0 ? Math.max(0, Math.round(settings.serviceFee)) : 0;
  const taxBase = subtotalMenu + subtotalAddon + serviceFee;
  const taxAmount = Math.round((taxBase * settings.taxRatePercent) / 100);
  const grandTotal = taxBase + taxAmount;

  return {
    subtotalMenu,
    subtotalAddon,
    serviceFee,
    taxAmount,
    grandTotal,
    totalQty,
  };
}
