import type { OutletSettings, Product } from './types';

export const HERO_IMAGE_URL = '/src/assets/images/streetcoffee_hero_1796282281185.jpg';

export const BARISTA_POUR_IMAGE_URL = '/src/assets/images/barista_pour_1796282280914.jpg';

const DRINK_SIZE_GROUP = {
  id: 'grp-size',
  key: 'size' as const,
  label: 'Ukuran',
  required: true,
  maxSelect: 1,
  defaultChoiceId: 'size-reg',
  choices: [
    { id: 'size-reg', label: 'Regular', delta: 0, available: true, volumeMl: 350 },
    { id: 'size-lrg', label: 'Large', delta: 5000, available: true, volumeMl: 500 },
  ],
};

const DRINK_TEMP_GROUP = (defaultTemp: 'temp-iced' | 'temp-hot' = 'temp-iced') => ({
  id: 'grp-temp',
  key: 'temp' as const,
  label: 'Suhu',
  required: true,
  maxSelect: 1,
  defaultChoiceId: defaultTemp,
  choices: [
    { id: 'temp-hot', label: 'Hot', delta: 0, available: true },
    { id: 'temp-iced', label: 'Iced', delta: 0, available: true },
  ],
});

const DRINK_SUGAR_GROUP = {
  id: 'grp-sugar',
  key: 'sugar' as const,
  label: 'Level Gula',
  required: true,
  maxSelect: 1,
  defaultChoiceId: 'sugar-100',
  choices: [
    { id: 'sugar-0', label: '0%', delta: 0, available: true },
    { id: 'sugar-25', label: '25%', delta: 0, available: true },
    { id: 'sugar-50', label: '50%', delta: 0, available: true },
    { id: 'sugar-100', label: '100%', delta: 0, available: true },
  ],
};

const DRINK_ICE_GROUP = {
  id: 'grp-ice',
  key: 'ice' as const,
  label: 'Level Es',
  required: true,
  maxSelect: 1,
  defaultChoiceId: 'ice-normal',
  showOnlyWhenTemp: 'Iced' as const,
  choices: [
    { id: 'ice-less', label: 'Less', delta: 0, available: true },
    { id: 'ice-normal', label: 'Normal', delta: 0, available: true },
    { id: 'ice-extra', label: 'Extra', delta: 0, available: true },
  ],
};

const DRINK_TOPPING_GROUP = (includeOatMilkOut = true) => ({
  id: 'grp-topping',
  key: 'topping' as const,
  label: 'Topping',
  required: false,
  maxSelect: 3,
  choices: [
    {
      id: 'top-boba',
      label: 'Boba',
      delta: 6000,
      available: true,
      description: 'Boba tapioka kenyal dimasak dengan gula aren.',
    },
    {
      id: 'top-cheese',
      label: 'Cheese Foam',
      delta: 7000,
      available: true,
      isNonVegan: true,
      description: 'Krim keju gurih (mengandung susu sapi).',
    },
    {
      id: 'top-shot',
      label: 'Extra Shot',
      delta: 5000,
      available: true,
      description: 'Tambahan 1 shot espresso house blend.',
    },
    {
      id: 'top-oat',
      label: 'Oat Milk',
      delta: 6000,
      available: !includeOatMilkOut,
      description: 'Ganti susu jadi oat milk nabati yang creamy.',
    },
  ],
});

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-kopi-susu-street',
    slug: 'kopi-susu-street',
    name: 'Kopi Susu Street',
    category: 'Kopi',
    basePrice: 22000,
    description:
      'Espresso house blend dipadu susu creamy dan gula aren asli. Pas buat nemenin nugas atau nongkrong sore.',
    image: '/src/assets/images/kopi_susu_street_1796282280550.jpg',
    tags: ['Best Seller'],
    available: true,
    sortOrder: 1,
    mainIngredients: 'Double espresso arabika-robusta, susu segar pasteurisasi, sirup gula aren murni.',
    allergens: 'Mengandung susu sapi (laktosa). Cheese Foam juga berbahan dasar susu.',
    guideNotes: {
      sizeInfo: 'Regular 350ml (1 shot espresso) atau Large 500ml (2 shot espresso).',
      tempInfo: 'Iced terasa lebih ringan dan menyegarkan; Hot lebih menonjolkan aroma gula aren.',
      sugarInfo: '0% tetap ada manis alami dari susu dan sedikit aren dasar; 50% pas buat harian; 100% standar manis StreetCoffee.',
      iceInfo: 'Less (±50% es, rasa lebih pekat), Normal (seimbang), Extra (paling dingin).',
      toppingInfo: 'Boba kenyal, Cheese Foam gurih (non-vegan), Extra Shot lebih nendang.',
    },
    optionGroups: [
      DRINK_SIZE_GROUP,
      DRINK_TEMP_GROUP('temp-iced'),
      DRINK_SUGAR_GROUP,
      DRINK_ICE_GROUP,
      DRINK_TOPPING_GROUP(true),
    ],
  },
  {
    id: 'prod-es-americano',
    slug: 'es-americano',
    name: 'Es Americano',
    category: 'Kopi',
    basePrice: 18000,
    description:
      'Espresso double shot dengan air mineral dingin. Bersih, ringan, dan bebas kalori tambahan.',
    image: '/src/assets/images/es_americano_1796282279820.jpg',
    tags: ['Vegan'],
    available: true,
    sortOrder: 2,
    mainIngredients: 'Espresso house blend 100% biji kopi, air mineral.',
    allergens: 'Bebas susu dan kacang. Topping Cheese Foam mengandung susu sapi (non-vegan).',
    guideNotes: {
      sizeInfo: 'Regular 350ml atau Large 500ml.',
      tempInfo: 'Hot lebih beraroma cokelat panggang; Iced lebih crisp dan segar.',
      sugarInfo: '0% murni tanpa pemanis sama sekali; 25–100% memakai sirup tebu cair.',
      iceInfo: 'Less bikin rasa kopi lebih kuat; Normal standar kafe.',
      toppingInfo: 'Extra Shot buat yang butuh fokus ekstra; hindari Cheese Foam jika vegan.',
    },
    optionGroups: [
      DRINK_SIZE_GROUP,
      DRINK_TEMP_GROUP('temp-iced'),
      DRINK_SUGAR_GROUP,
      DRINK_ICE_GROUP,
      {
        id: 'grp-topping',
        key: 'topping',
        label: 'Topping',
        required: false,
        maxSelect: 3,
        choices: [
          {
            id: 'top-shot',
            label: 'Extra Shot',
            delta: 5000,
            available: true,
            description: 'Tambahan 1 shot espresso.',
          },
          {
            id: 'top-cheese',
            label: 'Cheese Foam',
            delta: 7000,
            available: true,
            isNonVegan: true,
            description: 'Krim keju gurih (non-vegan / susu sapi).',
          },
        ],
      },
    ],
  },
  {
    id: 'prod-matcha-oat-latte',
    slug: 'matcha-oat-latte',
    name: 'Matcha Oat Latte',
    category: 'Non-Kopi',
    basePrice: 28000,
    description:
      'Matcha seremonial Uji diseduh manual dan dipadu susu oat nabati yang halus tanpa rasa sepat.',
    image: '/src/assets/images/matcha_oat_latte_1796282282208.jpg',
    tags: ['Vegan'],
    available: true,
    sortOrder: 3,
    mainIngredients: 'Bubuk matcha Uji Jepang, susu oat barista (nabati).',
    allergens: 'Mengandung gandum/oat. Topping Cheese Foam mengandung susu sapi (non-vegan).',
    guideNotes: {
      sizeInfo: 'Regular 350ml atau Large 500ml.',
      tempInfo: 'Hot menonjolkan umami teh hijau; Iced lebih creamy.',
      sugarInfo: '0% tetap terasa manis ringan alami dari susu oat.',
      iceInfo: 'Less menjaga kepekatan matcha hingga tetes terakhir.',
      toppingInfo: 'Boba cocok untuk sensasi chewy (vegan); Cheese Foam mengandung susu sapi.',
    },
    optionGroups: [
      DRINK_SIZE_GROUP,
      DRINK_TEMP_GROUP('temp-iced'),
      DRINK_SUGAR_GROUP,
      DRINK_ICE_GROUP,
      {
        id: 'grp-topping',
        key: 'topping',
        label: 'Topping',
        required: false,
        maxSelect: 3,
        choices: [
          { id: 'top-boba', label: 'Boba', delta: 6000, available: true, description: 'Boba gula aren kenyal.' },
          {
            id: 'top-cheese',
            label: 'Cheese Foam',
            delta: 7000,
            available: true,
            isNonVegan: true,
            description: 'Krim keju (mengandung susu sapi / non-vegan).',
          },
          { id: 'top-shot', label: 'Extra Shot', delta: 5000, available: true, description: 'Dirty matcha style dengan 1 shot espresso.' },
        ],
      },
    ],
  },
  {
    id: 'prod-es-cokelat-aren',
    slug: 'es-cokelat-aren',
    name: 'Es Cokelat Aren',
    category: 'Non-Kopi',
    basePrice: 24000,
    description:
      'Dark cocoa pekat berpadu susu segar dan gula aren karamel. Favorit buat yang pengen manis tanpa kafein tinggi.',
    image: '/src/assets/images/es_cokelat_aren_1796282301097.jpg',
    tags: ['Best Seller'],
    available: true,
    sortOrder: 4,
    mainIngredients: 'Dark cocoa 70%, susu segar, sirup gula aren.',
    allergens: 'Mengandung susu sapi.',
    guideNotes: {
      sizeInfo: 'Regular 350ml atau Large 500ml.',
      tempInfo: 'Hot terasa seperti hot chocolate kental; Iced lebih ringan.',
      sugarInfo: '0% tetap memiliki rasa cokelat-susu yang lembut; 50% paling seimbang.',
      iceInfo: 'Normal atau Less disarankan agar cokelat tetap rich.',
      toppingInfo: 'Cheese Foam + Cokelat bikin rasa makin gurih-manis.',
    },
    optionGroups: [
      DRINK_SIZE_GROUP,
      DRINK_TEMP_GROUP('temp-iced'),
      DRINK_SUGAR_GROUP,
      DRINK_ICE_GROUP,
      DRINK_TOPPING_GROUP(false),
    ],
  },
  {
    id: 'prod-nasi-ayam-sambal-matah',
    slug: 'nasi-ayam-sambal-matah',
    name: 'Nasi Ayam Sambal Matah',
    category: 'Makanan Berat',
    basePrice: 34000,
    description:
      'Nasi hangat pulen dengan ayam crispy fillet dan sambal matah serai segar racikan dapur.',
    image: '/src/assets/images/nasi_ayam_matah_1796282300185.jpg',
    tags: ['Pedas', 'Best Seller'],
    available: true,
    sortOrder: 5,
    mainIngredients: 'Beras pandan wangi, dada ayam fillet tepung, bawang merah, cabai rawit, serai, daun jeruk.',
    allergens: 'Mengandung terigu (gluten). Digoreng di minyak nabati.',
    guideNotes: {
      sizeInfo: 'Regular 1 porsi nasi + ayam 120g; Large +Rp6.000 ekstra nasi dan ayam 170g.',
      toppingInfo: 'Tambah Telur Mata Sapi atau Ekstra Sambal Matah.',
    },
    optionGroups: [
      {
        id: 'grp-size',
        key: 'size',
        label: 'Porsi',
        required: true,
        maxSelect: 1,
        defaultChoiceId: 'size-reg',
        choices: [
          { id: 'size-reg', label: 'Regular', delta: 0, available: true },
          { id: 'size-lrg', label: 'Large', delta: 6000, available: true },
        ],
      },
      {
        id: 'grp-spice',
        key: 'spice',
        label: 'Level Pedas',
        required: true,
        maxSelect: 1,
        defaultChoiceId: 'spice-med',
        choices: [
          { id: 'spice-mild', label: 'Tidak Pedas', delta: 0, available: true },
          { id: 'spice-med', label: 'Sedang', delta: 0, available: true },
          { id: 'spice-hot', label: 'Pedas Nampol', delta: 0, available: true },
        ],
      },
      {
        id: 'grp-topping',
        key: 'topping',
        label: 'Add-ons',
        required: false,
        maxSelect: 3,
        choices: [
          { id: 'top-egg', label: 'Telur Mata Sapi', delta: 5000, available: true, isNonVegan: true },
          { id: 'top-sambal', label: 'Ekstra Sambal Matah', delta: 4000, available: true },
        ],
      },
    ],
  },
  {
    id: 'prod-mie-nyemek-pedas',
    slug: 'mie-nyemek-pedas',
    name: 'Mie Nyemek Pedas',
    category: 'Makanan Berat',
    basePrice: 29000,
    description:
      'Mie telur kuah kental gurih pedas dengan sayuran segar, bawang goreng, dan telur orak-arik.',
    image: '/src/assets/images/mie_nyemek_pedas_1796282301008.jpg',
    tags: ['Pedas'],
    available: true,
    sortOrder: 6,
    mainIngredients: 'Mie telur, kaldu ayam gurih, kecap manis, cabai rawit ulek, sawi hijau, telur.',
    allergens: 'Mengandung gluten (terigu), telur, dan kedelai (kecap).',
    guideNotes: {
      sizeInfo: 'Regular 1 porsi; Large +Rp5.000 porsi mie 1.5x.',
      toppingInfo: 'Bisa tambah Bakso atau Telur Ceplok.',
    },
    optionGroups: [
      {
        id: 'grp-size',
        key: 'size',
        label: 'Porsi',
        required: true,
        maxSelect: 1,
        defaultChoiceId: 'size-reg',
        choices: [
          { id: 'size-reg', label: 'Regular', delta: 0, available: true },
          { id: 'size-lrg', label: 'Large', delta: 5000, available: true },
        ],
      },
      {
        id: 'grp-spice',
        key: 'spice',
        label: 'Level Pedas',
        required: true,
        maxSelect: 1,
        defaultChoiceId: 'spice-hot',
        choices: [
          { id: 'spice-med', label: 'Sedang', delta: 0, available: true },
          { id: 'spice-hot', label: 'Pedas', delta: 0, available: true },
          { id: 'spice-xhot', label: 'Level Maksimal', delta: 0, available: true },
        ],
      },
      {
        id: 'grp-topping',
        key: 'topping',
        label: 'Add-ons',
        required: false,
        maxSelect: 3,
        choices: [
          { id: 'top-bakso', label: 'Ekstra Bakso', delta: 6000, available: true },
          { id: 'top-egg', label: 'Telur Ceplok', delta: 5000, available: true },
        ],
      },
    ],
  },
  {
    id: 'prod-kentang-goreng-herb',
    slug: 'kentang-goreng-herb',
    name: 'Kentang Goreng Herb',
    category: 'Camilan',
    basePrice: 18000,
    description:
      'Kentang shoestring renyah bertabur rosemary, sea salt, dan disajikan dengan cocolan sambal racikan.',
    image: '/src/assets/images/kentang_goreng_herb_1796282301100.jpg',
    tags: ['Vegan'],
    available: true,
    sortOrder: 7,
    mainIngredients: 'Kentang shoestring, minyak nabati, rosemary kering, garam laut, saus sambal.',
    allergens: '100% nabati (vegan). Add-on Saus Keju mengandung susu sapi (non-vegan).',
    guideNotes: {
      sizeInfo: 'Regular 150g atau Large 250g buat sharing.',
      toppingInfo: 'Saus Keju bersifat non-vegan (mengandung susu).',
    },
    optionGroups: [
      {
        id: 'grp-size',
        key: 'size',
        label: 'Ukuran',
        required: true,
        maxSelect: 1,
        defaultChoiceId: 'size-reg',
        choices: [
          { id: 'size-reg', label: 'Regular', delta: 0, available: true },
          { id: 'size-lrg', label: 'Large', delta: 6000, available: true },
        ],
      },
      {
        id: 'grp-spice',
        key: 'spice',
        label: 'Saus Cocolan',
        required: true,
        maxSelect: 1,
        defaultChoiceId: 'sauce-sambal',
        choices: [
          { id: 'sauce-sambal', label: 'Sambal', delta: 0, available: true },
          { id: 'sauce-tomato', label: 'Tomat', delta: 0, available: true },
        ],
      },
      {
        id: 'grp-topping',
        key: 'topping',
        label: 'Add-ons',
        required: false,
        maxSelect: 2,
        choices: [
          {
            id: 'top-cheese-dip',
            label: 'Saus Keju',
            delta: 4000,
            available: true,
            isNonVegan: true,
          },
          { id: 'top-truffle', label: 'Bumbu Truffle', delta: 5000, available: true },
        ],
      },
    ],
  },
  {
    id: 'prod-pain-au-chocolat',
    slug: 'pain-au-chocolat',
    name: 'Pain au Chocolat',
    category: 'Camilan',
    basePrice: 19000,
    description:
      'Croissant renyah dengan isian cokelat hitam panggang. Cocok buat teman ngopi pagi.',
    image: '/src/assets/images/pain_au_chocolat_1796282301207.jpg',
    tags: [],
    available: false,
    sortOrder: 8,
    mainIngredients: 'Tepung terigu, mentega Prancis, cokelat hitam batang 54%, ragi.',
    allergens: 'Mengandung gluten (terigu), susu (mentega), dan telur.',
    guideNotes: {
      sizeInfo: '1 buah ukuran standar bakery (±85g).',
    },
    optionGroups: [
      {
        id: 'grp-size',
        key: 'size',
        label: 'Penyajian',
        required: true,
        maxSelect: 1,
        defaultChoiceId: 'size-reg',
        choices: [
          { id: 'size-reg', label: 'Regular (Hangat)', delta: 0, available: true },
        ],
      },
    ],
  },
];

export const INITIAL_SETTINGS: OutletSettings = {
  isOpen: true,
  openHoursText: 'Senin – Minggu · 08:00 – 22:00 WIB',
  nextOpenText: 'Buka besok pukul 08:00 WIB',
  taxRatePercent: 10,
  serviceFee: 0,
  address: 'Jl. Contoh Kopi No. 12, Kebayoran Baru, Jakarta Selatan',
  phone: '0812-0000-0000',
  email: 'halo@streetcoffee.example',
  banners: [
    {
      id: 'ban-1',
      title: 'Hemat Sore: Kopi + Camilan Mulai Rp35k',
      subtitle: 'Langsung pilih paket atau racik sendiri di katalog.',
      ctaLabel: 'Lihat Menu ≤ Rp35k',
      ctaHref: '/menu?budget=35000',
      active: false,
    },
  ],
};
