import 'dotenv/config';
import { INITIAL_ORDERS, INITIAL_PRODUCTS, INITIAL_SETTINGS, INITIAL_TOPPINGS } from '../src/shared/seed';
import { orderToRow } from '../src/server/orders';
import { productToRow, toppingToRow } from '../src/server/store';
import { supabase } from '../src/server/supabase';

async function main() {
  const products = await supabase
    .from('products')
    .upsert(INITIAL_PRODUCTS.map(productToRow));
  if (products.error) throw products.error;

  const toppings = await supabase
    .from('toppings')
    .upsert(INITIAL_TOPPINGS.map(toppingToRow));
  if (toppings.error) throw toppings.error;

  const settings = await supabase
    .from('outlet_settings')
    .upsert({ id: 1, data: INITIAL_SETTINGS });
  if (settings.error) throw settings.error;

  const orders = await supabase.from('orders').upsert(INITIAL_ORDERS.map(orderToRow));
  if (orders.error) throw orders.error;

  console.log(
    `Seed selesai: ${INITIAL_PRODUCTS.length} produk, ${INITIAL_TOPPINGS.length} topping, ${INITIAL_ORDERS.length} order demo.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
