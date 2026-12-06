import type { OutletSettings, Product, Topping } from '../shared/types';
import { dbError, supabase } from './supabase';

interface ProductRow {
  id: string;
  data: Product;
  stock: number;
  is_sold_out: boolean;
  sort_order: number;
}

interface ToppingRow {
  id: string;
  data: Topping;
}

function productFromRow(row: ProductRow): Product {
  return {
    ...row.data,
    stock: row.stock,
    isSoldOut: row.is_sold_out,
    sortOrder: row.sort_order,
  };
}

export function productToRow(product: Product): ProductRow {
  return {
    id: product.id,
    data: product,
    stock: product.stock,
    is_sold_out: product.isSoldOut,
    sort_order: product.sortOrder,
  };
}

function toppingFromRow(row: ToppingRow): Topping {
  return row.data;
}

export function toppingToRow(topping: Topping): ToppingRow {
  return { id: topping.id, data: topping };
}

export async function getProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('id,data,stock,is_sold_out,sort_order')
    .order('sort_order', { ascending: true });
  if (error) throw dbError('Baca produk gagal', error);
  return (data as ProductRow[]).map(productFromRow);
}

export async function getProductById(id: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from('products')
    .select('id,data,stock,is_sold_out,sort_order')
    .eq('id', id)
    .maybeSingle();
  if (error) throw dbError('Baca produk gagal', error);
  return data ? productFromRow(data as ProductRow) : null;
}

export async function getToppings(): Promise<Topping[]> {
  const { data, error } = await supabase.from('toppings').select('id,data');
  if (error) throw dbError('Baca topping gagal', error);
  return (data as ToppingRow[]).map(toppingFromRow);
}

export async function getSettings(): Promise<OutletSettings> {
  const { data, error } = await supabase
    .from('outlet_settings')
    .select('data')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw dbError('Baca settings gagal', error);
  if (!data) throw new Error('Settings belum ada. Jalankan `npm run seed` dulu.');
  return data.data as OutletSettings;
}

export async function getCatalog(): Promise<{
  products: Product[];
  toppings: Topping[];
  settings: OutletSettings;
}> {
  const [products, toppings, settings] = await Promise.all([
    getProducts(),
    getToppings(),
    getSettings(),
  ]);
  return { products, toppings, settings };
}

export async function saveProduct(product: Product): Promise<void> {
  const { error } = await supabase
    .from('products')
    .upsert({ ...productToRow(product), updated_at: new Date().toISOString() });
  if (error) throw dbError('Simpan produk gagal', error);
}

export async function saveTopping(topping: Topping): Promise<void> {
  const { error } = await supabase
    .from('toppings')
    .upsert({ ...toppingToRow(topping), updated_at: new Date().toISOString() });
  if (error) throw dbError('Simpan topping gagal', error);
}

export async function saveSettings(settings: OutletSettings): Promise<void> {
  const { error } = await supabase
    .from('outlet_settings')
    .upsert({ id: 1, data: settings, updated_at: new Date().toISOString() });
  if (error) throw dbError('Simpan settings gagal', error);
}

interface StockItem {
  productId: string;
  qty: number;
}

export async function reserveStock(items: StockItem[]): Promise<void> {
  const { error } = await supabase.rpc('reserve_stock', { p_items: items });
  if (error) throw error;
}

export async function releaseStock(items: StockItem[]): Promise<void> {
  const { error } = await supabase.rpc('release_stock', { p_items: items });
  if (error) throw dbError('Lepas stok gagal', error);
}
