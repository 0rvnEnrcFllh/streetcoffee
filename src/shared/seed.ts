import type { Order, OutletSettings, Product, Topping } from './types';

export const HERO_IMAGE =
  '/src/assets/images/hero_streetcoffee_friends_1796544449205.jpg';

export const CUSTOM_SECTION_IMAGE =
  '/src/assets/images/barista_pouring_milk_1796544448653.jpg';

export const INITIAL_TOPPINGS: Topping[] = [
  {
    id: 'boba',
    name: 'Boba',
    price: 6000,
    isSoldOut: false,
    isVegan: true,
    allergens: [],
    description: 'Boba tapioka kenyal dimasak dengan gula aren hangat.',
  },
  {
    id: 'cheese-foam',
    name: 'Cheese Foam',
    price: 7000,
    isSoldOut: false,
    isVegan: false,
    allergens: ['Susu sapi'],
    description: 'Krim keju gurih-manis lembut di atas minuman dingin.',
  },
  {
    id: 'extra-shot',
    name: 'Extra Shot',
    price: 5000,
    isSoldOut: false,
    isVegan: true,
    allergens: [],
    description: 'Tambahan 1 shot espresso house blend buat tendangan ekstra.',
  },
  {
    id: 'oat-milk',
    name: 'Oat Milk',
    price: 8000,
    isSoldOut: true,
    isVegan: true,
    allergens: ['Oat / Gluten'],
    description: 'Pengganti susu nabati bertekstur creamy dan ringan.',
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-kopi-susu',
    slug: 'kopi-susu-street',
    name: 'Kopi Susu Street',
    description:
      'Espresso house blend dipadu susu creamy dan gula aren asli. Pas buat nemenin nugas atau nongkrong sore.',
    category: 'Kopi',
    tags: ['Best Seller'],
    basePrice: 22000,
    image: '/src/assets/images/kopi_susu_street_1796544449355.jpg',
    isSoldOut: false,
    stock: 40,
    sortOrder: 1,
    searchKeywords: 'kopi susu gula aren espresso signature best seller',
    ingredients: ['Espresso house blend', 'Susu segar', 'Gula aren cair'],
    allergens: ['Susu sapi'],
    guide: {
      regularVolumeMl: 350,
      largeVolumeMl: 500,
      sugarNote:
        '0% tanpa tambahan gula (tetap ada manis alami susu dan aren), 50% pas buat harian, 100% standar manis StreetCoffee.',
      iceNote: 'Less (±50% es, rasa lebih pekat), Normal (seimbang), Extra (paling dingin).',
      tempNote: 'Iced lebih segar dan ringan; Hot terasa lebih creamy dan bold.',
    },
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true, volumeMl: 350 },
      { id: 'large', label: 'Large', priceDelta: 5000, isDefault: false, volumeMl: 500 },
    ],
    temps: [
      { id: 'hot', label: 'Hot', priceDelta: 0, isDefault: false },
      { id: 'iced', label: 'Iced', priceDelta: 0, isDefault: true },
    ],
    sugars: [
      { id: '0', label: '0%', priceDelta: 0, isDefault: false },
      { id: '25', label: '25%', priceDelta: 0, isDefault: false },
      { id: '50', label: '50%', priceDelta: 0, isDefault: false },
      { id: '100', label: '100%', priceDelta: 0, isDefault: true },
    ],
    ices: [
      { id: 'less', label: 'Less', priceDelta: 0, isDefault: false },
      { id: 'normal', label: 'Normal', priceDelta: 0, isDefault: true },
      { id: 'extra', label: 'Extra', priceDelta: 0, isDefault: false },
    ],
    allowedToppingIds: ['boba', 'cheese-foam', 'extra-shot', 'oat-milk'],
  },
  {
    id: 'prod-americano',
    slug: 'es-americano',
    name: 'Es Americano',
    description:
      'Double shot espresso house blend diseduh bersih dengan air mineral dingin. Ringan, clean, tanpa gula.',
    category: 'Kopi',
    tags: ['Vegan'],
    basePrice: 18000,
    image: '/src/assets/images/barista_pouring_milk_1796544448653.jpg',
    isSoldOut: false,
    stock: 50,
    sortOrder: 2,
    searchKeywords: 'black coffee kopi hitam espresso vegan hemat',
    ingredients: ['Double shot espresso arabika-robusta', 'Air mineral'],
    allergens: [],
    guide: {
      regularVolumeMl: 350,
      largeVolumeMl: 500,
      sugarNote: 'Standar 0% tanpa gula. Pilih 25%–50% jika ingin sedikit manis cair.',
      iceNote: 'Less (±50% es, karakter kopi lebih tebal), Normal (segar seimbang), Extra (dingin maksimal).',
      tempNote: 'Hot menonjolkan aroma cokelat panggang; Iced lebih crisp dan menyegarkan.',
    },
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true, volumeMl: 350 },
      { id: 'large', label: 'Large', priceDelta: 4000, isDefault: false, volumeMl: 500 },
    ],
    temps: [
      { id: 'hot', label: 'Hot', priceDelta: 0, isDefault: false },
      { id: 'iced', label: 'Iced', priceDelta: 0, isDefault: true },
    ],
    sugars: [
      { id: '0', label: '0%', priceDelta: 0, isDefault: true },
      { id: '25', label: '25%', priceDelta: 0, isDefault: false },
      { id: '50', label: '50%', priceDelta: 0, isDefault: false },
      { id: '100', label: '100%', priceDelta: 0, isDefault: false },
    ],
    ices: [
      { id: 'less', label: 'Less', priceDelta: 0, isDefault: false },
      { id: 'normal', label: 'Normal', priceDelta: 0, isDefault: true },
      { id: 'extra', label: 'Extra', priceDelta: 0, isDefault: false },
    ],
    allowedToppingIds: ['extra-shot'],
  },
  {
    id: 'prod-matcha-oat',
    slug: 'matcha-oat-latte',
    name: 'Matcha Oat Latte',
    description:
      'Bubuk matcha ceremonial grade dikocok halus bersama susu oat nabati. Earthy, creamy, dan 100% plant-based.',
    category: 'Non-Kopi',
    tags: ['Vegan'],
    basePrice: 28000,
    image: '/src/assets/images/matcha_oat_latte_1796544449610.jpg',
    isSoldOut: false,
    stock: 25,
    sortOrder: 3,
    searchKeywords: 'matcha green tea oat milk vegan non kopi',
    ingredients: ['Matcha ceremonial Uji', 'Susu oat nabati', 'Sirup tebu tipis'],
    allergens: ['Oat / Gluten'],
    guide: {
      regularVolumeMl: 350,
      largeVolumeMl: 480,
      sugarNote: '0% benar-benar tawar (rasa umami matcha murni), 50% manis ringan, 100% standar.',
      iceNote: 'Less (tekstur oat lebih kental), Normal (seimbang), Extra (dingin segar).',
      tempNote: 'Iced menonjolkan kesegaran daun teh; Hot terasa lebih silky.',
    },
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true, volumeMl: 350 },
      { id: 'large', label: 'Large', priceDelta: 6000, isDefault: false, volumeMl: 480 },
    ],
    temps: [
      { id: 'hot', label: 'Hot', priceDelta: 0, isDefault: false },
      { id: 'iced', label: 'Iced', priceDelta: 0, isDefault: true },
    ],
    sugars: [
      { id: '0', label: '0%', priceDelta: 0, isDefault: false },
      { id: '25', label: '25%', priceDelta: 0, isDefault: false },
      { id: '50', label: '50%', priceDelta: 0, isDefault: true },
      { id: '100', label: '100%', priceDelta: 0, isDefault: false },
    ],
    ices: [
      { id: 'less', label: 'Less', priceDelta: 0, isDefault: false },
      { id: 'normal', label: 'Normal', priceDelta: 0, isDefault: true },
      { id: 'extra', label: 'Extra', priceDelta: 0, isDefault: false },
    ],
    allowedToppingIds: ['boba', 'cheese-foam'],
  },
  {
    id: 'prod-cokelat-aren',
    slug: 'es-cokelat-aren',
    name: 'Es Cokelat Aren',
    description:
      'Kakao dark lokal yang pekat dipadu susu segar dan karamel gula aren. Comfort drink bebas kafein tinggi.',
    category: 'Non-Kopi',
    tags: ['Best Seller'],
    basePrice: 24000,
    image: '/src/assets/images/kopi_susu_street_1796544449355.jpg',
    isSoldOut: false,
    stock: 30,
    sortOrder: 4,
    searchKeywords: 'chocolate cocoa cokelat aren manis non kopi best seller',
    ingredients: ['Dark cocoa powder', 'Susu segar', 'Gula aren asli'],
    allergens: ['Susu sapi'],
    guide: {
      regularVolumeMl: 350,
      largeVolumeMl: 500,
      sugarNote: 'Basis kakao sudah punya manis tipis; 50% pas untuk pecinta dark chocolate.',
      iceNote: 'Less (rasa cokelat lebih tebal), Normal (pas), Extra (dingin segar).',
      tempNote: 'Hot seperti hot cocoa klasik; Iced pas buat cuaca panas.',
    },
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true, volumeMl: 350 },
      { id: 'large', label: 'Large', priceDelta: 5000, isDefault: false, volumeMl: 500 },
    ],
    temps: [
      { id: 'hot', label: 'Hot', priceDelta: 0, isDefault: false },
      { id: 'iced', label: 'Iced', priceDelta: 0, isDefault: true },
    ],
    sugars: [
      { id: '0', label: '0%', priceDelta: 0, isDefault: false },
      { id: '25', label: '25%', priceDelta: 0, isDefault: false },
      { id: '50', label: '50%', priceDelta: 0, isDefault: false },
      { id: '100', label: '100%', priceDelta: 0, isDefault: true },
    ],
    ices: [
      { id: 'less', label: 'Less', priceDelta: 0, isDefault: false },
      { id: 'normal', label: 'Normal', priceDelta: 0, isDefault: true },
      { id: 'extra', label: 'Extra', priceDelta: 0, isDefault: false },
    ],
    allowedToppingIds: ['boba', 'cheese-foam', 'oat-milk'],
  },
  {
    id: 'prod-nasi-matah',
    slug: 'nasi-ayam-sambal-matah',
    name: 'Nasi Ayam Sambal Matah',
    description:
      'Nasi hangat pulen dengan ayam fillet crispy gurih dan siraman sambal matah kecombrang segar.',
    category: 'Makanan Berat',
    tags: ['Pedas'],
    basePrice: 34000,
    image: '/src/assets/images/nasi_ayam_sambal_1796544450138.jpg',
    isSoldOut: false,
    stock: 20,
    sortOrder: 5,
    searchKeywords: 'nasi ayam sambal matah rice bowl makan berat pedas',
    ingredients: ['Nasi putih', 'Ayam fillet crispy', 'Bawang merah', 'Serai', 'Cabai rawit', 'Minyak kelapa'],
    allergens: ['Gluten (tepung ayam)'],
    guide: {
      sugarNote: 'Porsi makan siang mengenyangkan (±420g) dengan sambal matah dibuat fresh per pesanan.',
      spiceNote: 'Sedang cocok untuk harian; Ekstra Pedas memakai 2x takaran cabai rawit.',
    },
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true },
      { id: 'large', label: 'Porsi Jumbo', priceDelta: 7000, isDefault: false },
    ],
    spiceLevels: [
      { id: 'mild', label: 'Tidak Pedas', priceDelta: 0, isDefault: false },
      { id: 'medium', label: 'Pedas Sedang', priceDelta: 0, isDefault: true },
      { id: 'extra', label: 'Ekstra Pedas', priceDelta: 2000, isDefault: false },
    ],
    allowedToppingIds: [],
  },
  {
    id: 'prod-mie-nyemek',
    slug: 'mie-nyemek-pedas',
    name: 'Mie Nyemek Pedas',
    description:
      'Mie kuning kenyal dimasak kuah kental bumbu rempah pedas manis, lengkap dengan telur dan sayuran segar.',
    category: 'Makanan Berat',
    tags: ['Pedas'],
    basePrice: 29000,
    image: '/src/assets/images/nasi_ayam_sambal_1796544450138.jpg',
    isSoldOut: false,
    stock: 20,
    sortOrder: 6,
    searchKeywords: 'mie nyemek noodle pedas makan berat hangat',
    ingredients: ['Mie telur', 'Telur ayam', 'Sawi hijau', 'Bumbu cabai kecap'],
    allergens: ['Gluten', 'Telur', 'Kedelai'],
    guide: {
      sugarNote: 'Dimasak hangat saat pesanan dikonfirmasi. Kuah kental gurih-pedas.',
      spiceNote: 'Level Pedas Nampol menggunakan racikan sambal ulek khusus dapur.',
    },
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true },
      { id: 'large', label: 'Double Mie', priceDelta: 6000, isDefault: false },
    ],
    spiceLevels: [
      { id: 'medium', label: 'Pedas Sedang', priceDelta: 0, isDefault: true },
      { id: 'hot', label: 'Pedas Nampol', priceDelta: 2000, isDefault: false },
    ],
    allowedToppingIds: [],
  },
  {
    id: 'prod-kentang-herb',
    slug: 'kentang-goreng-herb',
    name: 'Kentang Goreng Herb',
    description:
      'Kentang potong renyah ditaburi rosemary, bawang putih panggang, dan garam laut. Enak buat sharing.',
    category: 'Camilan',
    tags: ['Vegan'],
    basePrice: 18000,
    image: '/src/assets/images/pastry_and_fries_1796544450139.jpg',
    isSoldOut: false,
    stock: 35,
    sortOrder: 7,
    searchKeywords: 'kentang goreng french fries camilan vegan hemat sharing',
    ingredients: ['Kentang potong', 'Minyak nabati', 'Rosemary kering', 'Bubuk bawang putih', 'Saus sambal'],
    allergens: [],
    guide: {
      sugarNote: 'Digoreng renyah dadakan (±180g), lengkap dengan cocolan sambal botol terpisah.',
    },
    sizes: [
      { id: 'regular', label: 'Regular', priceDelta: 0, isDefault: true },
      { id: 'sharing', label: 'Sharing Box', priceDelta: 8000, isDefault: false },
    ],
    allowedToppingIds: [],
  },
  {
    id: 'prod-pain-au-chocolat',
    slug: 'pain-au-chocolat',
    name: 'Pain au Chocolat',
    description:
      'Croissant renyah berlapis mentega dengan isian cokelat hitam panggang. Cocok buat teman ngopi pagi.',
    category: 'Camilan',
    tags: [],
    basePrice: 19000,
    image: '/src/assets/images/pastry_and_fries_1796544450139.jpg',
    isSoldOut: true,
    stock: 0,
    sortOrder: 8,
    searchKeywords: 'pain au chocolat croissant pastry camilan cokelat',
    ingredients: ['Tepung terigu', 'Mentega fermentasi', 'Dark chocolate baton'],
    allergens: ['Gluten', 'Susu sapi'],
    guide: {
      sugarNote: 'Dipanggang setiap pagi jam 07:30 WIB dalam batch terbatas.',
    },
    sizes: [{ id: 'regular', label: '1 Pcs', priceDelta: 0, isDefault: true }],
    allowedToppingIds: [],
  },
];

export const INITIAL_SETTINGS: OutletSettings = {
  name: 'StreetCoffee',
  isOpen: true, // ponytail: forced open for simulation, upgrades via admin toggle.
  closedMessage: 'Outlet lagi tutup sebentar. Buka lagi besok jam 08:00 WIB!',
  openHours: 'Senin – Minggu · 08:00 – 22:00 WIB',
  address: 'Jl. Contoh Kopi No. 12, Kebayoran Baru, Jakarta Selatan',
  phone: '0812-0000-0000',
  email: 'halo@streetcoffee.example',
  taxRate: 0.1,
  serviceFee: 0,
  qrisDeadlineMinutes: 15,
  cashDeadlineMinutes: 20,
  banners: [
    {
      id: 'b1',
      text: 'Kopi Susu Street + Kentang Herb cuma Rp40k-an, pas buat nugas.',
      active: true,
    },
  ],
};

export const INITIAL_ORDERS: Order[] = [];
