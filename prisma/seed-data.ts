/**
 * Static catalogue, delivery and content data used by prisma/seed.ts.
 * Prices are in whole KES here and converted to integer cents by the seed.
 * Supplier cost has been set so that every active product clears the pricing
 * engine's minimum margin floor with the default fee settings.
 */

export type Glyph = "phone" | "laptop" | "tv" | "fridge" | "kitchen" | "sneaker" | "bag" | "shield" | "office" | "game" | "beauty" | "sport" | "grid";

export type SeedCategory = {
  name: string;
  slug: string;
  icon: string;
  glyph: Glyph;
  minMarginPct: number;
  palette: [string, string];
  accent: string;
  description: string;
  children?: { name: string; slug: string }[];
};

export const CATEGORY_TREE: SeedCategory[] = [
  {
    name: "Phones & Tablets",
    slug: "phones-tablets",
    icon: "Smartphone",
    glyph: "phone",
    minMarginPct: 6,
    palette: ["#1D4ED8", "#1E1B4B"],
    accent: "#60A5FA",
    description: "Latest smartphones and tablets from Samsung, Xiaomi, Infinix, Tecno and more — genuine devices with warranty and M-Pesa checkout.",
    children: [
      { name: "Smartphones", slug: "smartphones" },
      { name: "Tablets", slug: "tablets" },
      { name: "Phone Accessories", slug: "phone-accessories" },
    ],
  },
  {
    name: "Laptops & Computers",
    slug: "laptops-computers",
    icon: "Laptop",
    glyph: "laptop",
    minMarginPct: 6,
    palette: ["#0F766E", "#0F172A"],
    accent: "#2DD4BF",
    description: "Laptops, monitors, printers and computer accessories for work, school and gaming — with genuine specs and warranty.",
    children: [
      { name: "Laptops", slug: "laptops" },
      { name: "Desktops & Monitors", slug: "desktops-monitors" },
      { name: "Printers & Scanners", slug: "printers" },
      { name: "Computer Accessories", slug: "computer-accessories" },
    ],
  },
  {
    name: "TVs & Electronics",
    slug: "electronics",
    icon: "Tv",
    glyph: "tv",
    minMarginPct: 8,
    palette: ["#6D28D9", "#1E1B4B"],
    accent: "#C4B5FD",
    description: "Smart TVs, soundbars, headphones and home entertainment electronics at Super Deals prices.",
    children: [
      { name: "TVs", slug: "tvs" },
      { name: "Audio & Headphones", slug: "audio" },
    ],
  },
  {
    name: "Home Appliances",
    slug: "home-appliances",
    icon: "Plug",
    glyph: "fridge",
    minMarginPct: 12,
    palette: ["#0369A1", "#0C4A6E"],
    accent: "#7DD3FC",
    description: "Fridges, washing machines, air fryers and everyday appliances that make home life easier.",
    children: [
      { name: "Fridges & Freezers", slug: "fridges" },
      { name: "Washing Machines", slug: "washing-machines" },
      { name: "Small Appliances", slug: "small-appliances" },
    ],
  },
  {
    name: "Kitchen & Dining",
    slug: "kitchen-dining",
    icon: "UtensilsCrossed",
    glyph: "kitchen",
    minMarginPct: 14,
    palette: ["#B45309", "#7C2D12"],
    accent: "#FCD34D",
    description: "Cookware, blenders, kettles and kitchen essentials for Kenyan kitchens.",
    children: [
      { name: "Cookware", slug: "cookware" },
      { name: "Kettles & Blenders", slug: "kettles-blenders" },
    ],
  },
  {
    name: "Sneakers & Footwear",
    slug: "sneakers-footwear",
    icon: "Footprints",
    glyph: "sneaker",
    minMarginPct: 18,
    palette: ["#BE123C", "#4C0519"],
    accent: "#FDA4AF",
    description: "Authentic sneakers and everyday footwear from Nike, Adidas, Puma, New Balance and more.",
    children: [
      { name: "Men's Sneakers", slug: "mens-sneakers" },
      { name: "Women's Sneakers", slug: "womens-sneakers" },
    ],
  },
  {
    name: "Fashion & Accessories",
    slug: "fashion-accessories",
    icon: "Shirt",
    glyph: "bag",
    minMarginPct: 20,
    palette: ["#A21CAF", "#4A044E"],
    accent: "#F0ABFC",
    description: "Bags, watches, apparel and accessories to finish any look.",
    children: [
      { name: "Bags & Backpacks", slug: "bags-backpacks" },
      { name: "Watches & Jewellery", slug: "watches-jewellery" },
      { name: "Men's Fashion", slug: "mens-fashion" },
      { name: "Women's Fashion", slug: "womens-fashion" },
    ],
  },
  {
    name: "Smart Home & Security",
    slug: "smart-home-security",
    icon: "ShieldCheck",
    glyph: "shield",
    minMarginPct: 12,
    palette: ["#115E59", "#042F2E"],
    accent: "#5EEAD4",
    description: "Smart plugs, Wi-Fi cameras and security devices to protect and automate your home.",
    children: [
      { name: "Smart Lighting & Plugs", slug: "smart-lighting" },
      { name: "Security Cameras", slug: "security-cameras" },
    ],
  },
  {
    name: "Office & Productivity",
    slug: "office-productivity",
    icon: "Briefcase",
    glyph: "office",
    minMarginPct: 12,
    palette: ["#334155", "#0F172A"],
    accent: "#FBBF24",
    description: "Office chairs, printers, stationery and supplies for home offices, schools and businesses.",
    children: [
      { name: "Office Chairs", slug: "office-chairs" },
      { name: "Stationery & Supplies", slug: "stationery" },
    ],
  },
  {
    name: "Gaming & Entertainment",
    slug: "gaming-entertainment",
    icon: "Gamepad2",
    glyph: "game",
    minMarginPct: 8,
    palette: ["#4338CA", "#111827"],
    accent: "#A5B4FC",
    description: "Consoles, controllers and gaming accessories for serious play.",
    children: [
      { name: "Consoles", slug: "consoles" },
      { name: "Gaming Accessories", slug: "gaming-accessories" },
    ],
  },
  {
    name: "Beauty & Personal Care",
    slug: "beauty-care",
    icon: "Sparkles",
    glyph: "beauty",
    minMarginPct: 18,
    palette: ["#DB2777", "#500724"],
    accent: "#FBCFE8",
    description: "Skincare, grooming and hair styling essentials from trusted brands.",
    children: [
      { name: "Skincare & Grooming", slug: "skincare-grooming" },
      { name: "Hair & Styling", slug: "hair-styling" },
    ],
  },
  {
    name: "Sports & Outdoor",
    slug: "sports-outdoor",
    icon: "Dumbbell",
    glyph: "sport",
    minMarginPct: 15,
    palette: ["#15803D", "#052E16"],
    accent: "#86EFAC",
    description: "Fitness equipment, yoga gear and outdoor essentials for active living.",
    children: [
      { name: "Fitness Equipment", slug: "fitness-equipment" },
      { name: "Outdoor & Camping", slug: "outdoor-camping" },
    ],
  },
];

export const BRANDS: { name: string; category: string }[] = [
  { name: "Samsung", category: "phones-tablets" },
  { name: "Xiaomi", category: "phones-tablets" },
  { name: "Infinix", category: "phones-tablets" },
  { name: "Tecno", category: "phones-tablets" },
  { name: "Oraimo", category: "phones-tablets" },
  { name: "Anker", category: "phones-tablets" },
  { name: "HP", category: "laptops-computers" },
  { name: "Dell", category: "laptops-computers" },
  { name: "Lenovo", category: "laptops-computers" },
  { name: "Apple", category: "laptops-computers" },
  { name: "Logitech", category: "laptops-computers" },
  { name: "Canon", category: "laptops-computers" },
  { name: "LG", category: "electronics" },
  { name: "Hisense", category: "electronics" },
  { name: "Sony", category: "electronics" },
  { name: "JBL", category: "electronics" },
  { name: "Ramtons", category: "home-appliances" },
  { name: "Bruhm", category: "home-appliances" },
  { name: "Von", category: "home-appliances" },
  { name: "Mika", category: "kitchen-dining" },
  { name: "Sunshine", category: "kitchen-dining" },
  { name: "Nike", category: "sneakers-footwear" },
  { name: "Adidas", category: "sneakers-footwear" },
  { name: "Puma", category: "sneakers-footwear" },
  { name: "New Balance", category: "sneakers-footwear" },
  { name: "Converse", category: "sneakers-footwear" },
  { name: "Vans", category: "sneakers-footwear" },
  { name: "Levi's", category: "fashion-accessories" },
  { name: "Zara", category: "fashion-accessories" },
  { name: "Casio", category: "fashion-accessories" },
  { name: "Tenda", category: "smart-home-security" },
  { name: "Tuya", category: "smart-home-security" },
  { name: "Eufy", category: "smart-home-security" },
  { name: "ErgoPro", category: "office-productivity" },
  { name: "Oxford", category: "office-productivity" },
  { name: "Microsoft", category: "gaming-entertainment" },
  { name: "CeraVe", category: "beauty-care" },
  { name: "Nivea", category: "beauty-care" },
  { name: "Remington", category: "beauty-care" },
  { name: "PowerFit", category: "sports-outdoor" },
  { name: "Lotus", category: "sports-outdoor" },
  { name: "Highland", category: "sports-outdoor" },
];

export type SeedVariant = { name: string; options: [string, string][]; price?: number; compare?: number; cost?: number; stock: number };

export type SeedProduct = {
  slug: string;
  name: string;
  cat: string;
  brand: string;
  price: number;
  compare?: number;
  cost: number;
  stock?: number;
  source?: "OWNED" | "SUPPLIER";
  supplier?: "sokoni" | "mavuno" | "kicks254" | "pixelpoint";
  condition?: "NEW" | "REFURBISHED" | "USED";
  warranty?: number;
  weight?: number;
  featured?: boolean;
  shipping?: "STANDARD" | "HEAVY" | "FRAGILE";
  blurb: string;
  highlights: string[];
  specs?: [string, string][];
  variants?: SeedVariant[];
  sales?: number;
  views?: number;
  wishes?: number;
  status?: "ACTIVE" | "DRAFT" | "PENDING_REVIEW" | "DISABLED";
  resellerPct?: number;
};

export const PRODUCTS: SeedProduct[] = [
  // ── Phones & Tablets ────────────────────────────────────────────────────────
  {
    slug: "samsung-galaxy-a55-5g",
    name: "Samsung Galaxy A55 5G",
    cat: "smartphones",
    brand: "Samsung",
    price: 42999,
    compare: 47999,
    cost: 37000,
    stock: 30,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 213,
    featured: true,
    sales: 42,
    views: 1860,
    wishes: 61,
    blurb: "a 6.6\" Super AMOLED 120Hz display, 50MP OIS camera and a 5,000mAh battery that easily lasts a full day.",
    highlights: ["6.6\" Super AMOLED 120Hz display", "50MP OIS main camera + 12MP ultrawide", "5,000mAh battery with 25W fast charging", "4 years of Android updates"],
    specs: [["Display", "6.6\" Super AMOLED, 1080 x 2340, 120Hz"], ["Processor", "Exynos 1480 octa-core"], ["Rear camera", "50MP OIS + 12MP ultrawide + 5MP macro"], ["Battery", "5,000mAh, 25W wired charging"], ["OS", "Android 14, One UI 6.1"]],
    variants: [
      { name: "8GB / 128GB — Awesome Navy", options: [["Storage", "128GB"], ["Colour", "Awesome Navy"]], price: 42999, compare: 47999, cost: 37000, stock: 12 },
      { name: "8GB / 256GB — Awesome Iceblue", options: [["Storage", "256GB"], ["Colour", "Awesome Iceblue"]], price: 46999, compare: 52999, cost: 40500, stock: 18 },
    ],
  },
  {
    slug: "infinix-hot-50-pro",
    name: "Infinix Hot 50 Pro 4G 256GB",
    cat: "smartphones",
    brand: "Infinix",
    price: 27999,
    compare: 32999,
    cost: 23500,
    stock: 35,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 190,
    featured: true,
    sales: 68,
    views: 2410,
    wishes: 74,
    blurb: "a slim 7.4mm design with a 120Hz AMOLED screen, 50MP camera and 5,000mAh battery at a price that is hard to beat.",
    highlights: ["6.78\" 120Hz AMOLED display", "50MP AI dual camera", "256GB storage + 8GB RAM", "5,000mAh battery, 33W fast charge"],
    specs: [["Display", "6.78\" AMOLED, 1080 x 2436, 120Hz"], ["Processor", "Helio G100"], ["Storage", "256GB + microSD"], ["Battery", "5,000mAh, 33W"]],
  },
  {
    slug: "xiaomi-redmi-note-14",
    name: "Xiaomi Redmi Note 14 256GB/8GB",
    cat: "smartphones",
    brand: "Xiaomi",
    price: 31999,
    compare: 36999,
    cost: 27500,
    stock: 24,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 196,
    sales: 51,
    views: 1980,
    wishes: 48,
    blurb: "a 108MP camera, 120Hz AMOLED display and all-day battery with 33W fast charging.",
    highlights: ["108MP triple camera", "6.67\" 120Hz AMOLED display", "256GB storage, 8GB RAM", "5,500mAh battery, 33W fast charge"],
    specs: [["Display", "6.67\" AMOLED, 2400 x 1080, 120Hz"], ["Processor", "MediaTek Helio G99 Ultra"], ["Main camera", "108MP"], ["Battery", "5,500mAh, 33W"]],
  },
  {
    slug: "tecno-camon-30",
    name: "Tecno Camon 30 256GB/8GB",
    cat: "smartphones",
    brand: "Tecno",
    price: 29999,
    compare: 34999,
    cost: 25800,
    stock: 0,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 198,
    sales: 29,
    views: 1320,
    wishes: 33,
    blurb: "a 50MP Sony sensor camera, 70W fast charging and a premium vegan-leather finish.",
    highlights: ["50MP Sony IMX896 camera", "6.78\" 120Hz AMOLED display", "5,000mAh with 70W fast charging", "256GB storage + 8GB RAM"],
    specs: [["Display", "6.78\" AMOLED, 120Hz"], ["Processor", "MediaTek Helio G99 Ultimate"], ["Battery", "5,000mAh, 70W"]],
  },
  {
    slug: "samsung-galaxy-tab-a9-plus",
    name: "Samsung Galaxy Tab A9+ 64GB Wi-Fi",
    cat: "tablets",
    brand: "Samsung",
    price: 28999,
    compare: 32999,
    cost: 25000,
    stock: 14,
    warranty: 12,
    weight: 480,
    sales: 17,
    views: 740,
    wishes: 21,
    blurb: "an 11\" 90Hz screen with quad speakers — perfect for streaming, online classes and light work.",
    highlights: ["11\" FHD+ 90Hz display", "Quad Dolby Atmos speakers", "7,040mAh battery", "Up to 1TB microSD expansion"],
    specs: [["Display", "11\" TFT, 1920 x 1200, 90Hz"], ["Processor", "Snapdragon 695"], ["Battery", "7,040mAh"], ["Weight", "480g"]],
  },
  {
    slug: "oraimo-20w-fast-charger",
    name: "Oraimo 20W Fast Charger + Type-C Cable",
    cat: "phone-accessories",
    brand: "Oraimo",
    price: 1499,
    compare: 1999,
    cost: 850,
    stock: 120,
    warranty: 6,
    weight: 120,
    sales: 210,
    views: 1650,
    wishes: 14,
    blurb: "a compact 20W wall charger with a durable Type-C cable for fast everyday charging.",
    highlights: ["20W fast charging", "Universal Type-C output", "Over-current and surge protection", "Includes 1m Type-C cable"],
    specs: [["Output", "20W max"], ["Port", "USB Type-C"], ["Cable", "1m Type-C included"]],
  },
  {
    slug: "anker-powercore-10000",
    name: "Anker PowerCore 10,000mAh Power Bank",
    cat: "phone-accessories",
    brand: "Anker",
    price: 3499,
    compare: 4499,
    cost: 2450,
    stock: 60,
    warranty: 18,
    weight: 240,
    sales: 96,
    views: 1280,
    wishes: 27,
    blurb: "slim, pocket-friendly backup power with Anker's MultiProtect safety system and 20W USB-C output.",
    highlights: ["10,000mAh capacity", "20W USB-C PD output", "Charges most phones 2–3 times", "MultiProtect safety system"],
    specs: [["Capacity", "10,000mAh"], ["Output", "20W USB-C PD + 12W USB-A"], ["Weight", "240g"]],
  },

  // ── Laptops & Computers ─────────────────────────────────────────────────────
  {
    slug: "hp-pavilion-15-i5-12th-gen",
    name: "HP Pavilion 15 Core i5-1235U",
    cat: "laptops",
    brand: "HP",
    price: 68999,
    compare: 76999,
    cost: 59000,
    stock: 25,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 1750,
    featured: true,
    resellerPct: 3,
    sales: 31,
    views: 2540,
    wishes: 88,
    blurb: "a 15.6\" Full HD laptop with a 12th Gen Intel Core processor, fast SSD storage and a full-size keyboard for work and study.",
    highlights: ["12th Gen Intel Core i5-1235U", "15.6\" Full HD IPS anti-glare display", "Fast NVMe SSD storage", "Windows 11 Home + 1-year warranty"],
    specs: [["Display", "15.6\" FHD (1920 x 1080) IPS"], ["Processor", "Intel Core i5-1235U (10 cores, up to 4.4GHz)"], ["Graphics", "Intel Iris Xe"], ["Ports", "USB-C, 2x USB-A, HDMI, 3.5mm"], ["OS", "Windows 11 Home"]],
    variants: [
      { name: "Core i5 · 8GB RAM / 512GB SSD", options: [["RAM", "8GB"], ["Storage", "512GB SSD"]], price: 68999, compare: 76999, cost: 59000, stock: 12 },
      { name: "Core i5 · 16GB RAM / 512GB SSD", options: [["RAM", "16GB"], ["Storage", "512GB SSD"]], price: 76999, compare: 84999, cost: 66000, stock: 8 },
      { name: "Core i7 · 16GB RAM / 1TB SSD", options: [["RAM", "16GB"], ["Storage", "1TB SSD"]], price: 94999, compare: 104999, cost: 82000, stock: 5 },
    ],
  },
  {
    slug: "lenovo-ideapad-slim-3-ryzen-5",
    name: "Lenovo IdeaPad Slim 3 Ryzen 5 7520U",
    cat: "laptops",
    brand: "Lenovo",
    price: 57999,
    compare: 64999,
    cost: 49500,
    stock: 15,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 1620,
    sales: 26,
    views: 1490,
    wishes: 40,
    blurb: "a thin and light everyday laptop with AMD Ryzen 5 performance, 8GB RAM and a 512GB SSD.",
    highlights: ["AMD Ryzen 5 7520U", "15.6\" FHD display", "8GB LPDDR5 RAM / 512GB SSD", "Up to 8 hours battery life"],
    specs: [["Display", "15.6\" FHD TN, 300 nits"], ["Processor", "AMD Ryzen 5 7520U"], ["Memory", "8GB LPDDR5 soldered"], ["Storage", "512GB NVMe SSD"]],
  },
  {
    slug: "dell-inspiron-15-i7-13th-gen",
    name: "Dell Inspiron 15 Core i7-1355U 16GB/512GB",
    cat: "laptops",
    brand: "Dell",
    price: 109999,
    compare: 124999,
    cost: 96000,
    stock: 6,
    warranty: 12,
    weight: 1780,
    featured: true,
    sales: 12,
    views: 1210,
    wishes: 52,
    blurb: "a productivity powerhouse with a 13th Gen Intel Core i7, 16GB RAM and a bright 15.6\" Full HD screen.",
    highlights: ["13th Gen Intel Core i7-1355U", "16GB DDR4 RAM / 512GB SSD", "15.6\" FHD 120Hz display", "Backlit keyboard & fingerprint reader"],
    specs: [["Display", "15.6\" FHD 120Hz, 250 nits"], ["Processor", "Intel Core i7-1355U"], ["Memory", "16GB DDR4"], ["Storage", "512GB NVMe SSD"], ["OS", "Windows 11 Home"]],
  },
  {
    slug: "apple-macbook-air-m2-13",
    name: "Apple MacBook Air 13\" M2 8GB/256GB",
    cat: "laptops",
    brand: "Apple",
    price: 129999,
    compare: 144999,
    cost: 112000,
    stock: 5,
    warranty: 12,
    weight: 1240,
    featured: true,
    sales: 9,
    views: 1730,
    wishes: 71,
    blurb: "the fanless MacBook Air with the M2 chip — fast, silent and with up to 18 hours of battery life.",
    highlights: ["Apple M2 chip (8-core CPU, 8-core GPU)", "13.6\" Liquid Retina display", "8GB unified memory / 256GB SSD", "Up to 18 hours battery life"],
    specs: [["Display", "13.6\" Liquid Retina, 2560 x 1664"], ["Chip", "Apple M2"], ["Memory", "8GB unified"], ["Storage", "256GB SSD"], ["Weight", "1.24kg"]],
  },
  {
    slug: "hp-24f-238-inch-monitor",
    name: "HP 24F 23.8\" Full HD IPS Monitor",
    cat: "desktops-monitors",
    brand: "HP",
    price: 18999,
    compare: 21999,
    cost: 15500,
    stock: 16,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 3200,
    shipping: "FRAGILE",
    sales: 19,
    views: 640,
    wishes: 12,
    blurb: "a slim-bezel 23.8\" IPS monitor with vivid Full HD colour and HDMI + VGA inputs.",
    highlights: ["23.8\" Full HD IPS panel", "Ultra-slim bezel design", "HDMI and VGA inputs", "178° wide viewing angles"],
    specs: [["Screen size", "23.8\""], ["Resolution", "1920 x 1080"], ["Panel", "IPS, 75Hz"], ["Inputs", "1x HDMI, 1x VGA"]],
  },
  {
    slug: "logitech-mk270-wireless-combo",
    name: "Logitech MK270 Wireless Keyboard & Mouse Combo",
    cat: "computer-accessories",
    brand: "Logitech",
    price: 4299,
    compare: 4999,
    cost: 3200,
    stock: 48,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 680,
    sales: 74,
    views: 920,
    wishes: 18,
    blurb: "a reliable wireless keyboard and mouse combo with long battery life and a single tiny USB receiver.",
    highlights: ["2.4GHz wireless with one USB receiver", "Long battery life (up to 24 months)", "Spill-resistant keyboard", "Plug and play — no drivers needed"],
    specs: [["Connection", "2.4GHz wireless"], ["Keyboard battery", "2x AAA (up to 36 months)"], ["Mouse battery", "1x AA (up to 12 months)"]],
  },
  {
    slug: "hp-laserjet-m141w-printer",
    name: "HP LaserJet M141w Wireless Printer",
    cat: "printers",
    brand: "HP",
    price: 26999,
    compare: 30999,
    cost: 22800,
    stock: 9,
    warranty: 12,
    weight: 5600,
    shipping: "HEAVY",
    sales: 14,
    views: 510,
    wishes: 9,
    blurb: "a compact black-and-white laser printer with Wi-Fi printing and scanning for small offices.",
    highlights: ["Print, scan and copy", "Wi-Fi & HP Smart app printing", "Up to 20 pages per minute", "Compact footprint"],
    specs: [["Type", "Monochrome laser multi-function"], ["Speed", "Up to 20 ppm"], ["Connectivity", "Wi-Fi, USB 2.0"], ["Functions", "Print, scan, copy"]],
  },
  {
    slug: "anker-usb-c-hub-7-in-1",
    name: "Anker 7-in-1 USB-C Hub with HDMI",
    cat: "computer-accessories",
    brand: "Anker",
    price: 6999,
    compare: 8499,
    cost: 5100,
    stock: 30,
    warranty: 18,
    weight: 90,
    sales: 33,
    views: 470,
    wishes: 11,
    blurb: "expand a single USB-C port into HDMI 4K, USB 3.0, card readers and pass-through charging.",
    highlights: ["4K HDMI output", "2x USB-A 3.0 + USB-C data", "SD and microSD card slots", "100W pass-through charging"],
    specs: [["Ports", "HDMI, 2x USB-A, USB-C data, USB-C PD, SD, microSD"], ["Video", "4K @ 30Hz"], ["Power delivery", "Up to 100W pass-through"]],
  },
  {
    slug: "hp-15-6-laptop-backpack",
    name: "HP 15.6\" Everyday Laptop Backpack",
    cat: "bags-backpacks",
    brand: "HP",
    price: 2999,
    compare: 3999,
    cost: 1900,
    stock: 36,
    warranty: 6,
    weight: 520,
    sales: 44,
    views: 600,
    wishes: 15,
    blurb: "a water-resistant backpack with a padded 15.6\" laptop sleeve and multiple organiser pockets.",
    highlights: ["Fits laptops up to 15.6\"", "Water-resistant fabric", "Padded shoulder straps", "Front and side pockets"],
    specs: [["Capacity", "20L"], ["Laptop sleeve", "Up to 15.6\""], ["Material", "Water-resistant polyester"]],
  },

  // ── TVs & Electronics ───────────────────────────────────────────────────────
  {
    slug: "hisense-43a6k-4k-smart-tv",
    name: "Hisense 43\" A6K 4K UHD Smart TV",
    cat: "tvs",
    brand: "Hisense",
    price: 36999,
    compare: 44999,
    cost: 31500,
    stock: 12,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 24,
    weight: 7500,
    shipping: "FRAGILE",
    featured: true,
    sales: 23,
    views: 1420,
    wishes: 36,
    blurb: "a 43-inch 4K UHD Smart TV with Dolby Vision, VIDAA OS and built-in Wi-Fi for Netflix, YouTube and Showmax.",
    highlights: ["43\" 4K UHD (3840 x 2160)", "Dolby Vision HDR", "VIDAA Smart OS with Netflix & YouTube", "DTS Virtual:X sound"],
    specs: [["Screen size", "43\""], ["Resolution", "4K UHD, 60Hz"], ["Smart OS", "VIDAA U6"], ["Ports", "3x HDMI, 2x USB, Wi-Fi, Bluetooth"]],
  },
  {
    slug: "lg-55ur7800-4k-smart-tv",
    name: "LG 55\" UR7800 4K UHD Smart TV",
    cat: "tvs",
    brand: "LG",
    price: 64999,
    compare: 74999,
    cost: 54800,
    stock: 6,
    warranty: 24,
    weight: 14500,
    shipping: "FRAGILE",
    sales: 11,
    views: 1100,
    wishes: 29,
    blurb: "a 55-inch 4K Smart TV powered by LG's a5 AI processor with webOS and Magic Remote support.",
    highlights: ["55\" 4K UHD with HDR10 Pro", "α5 AI Processor 4K Gen6", "webOS 23 with ThinQ AI", "Game Optimizer & ALLM"],
    specs: [["Screen size", "55\""], ["Resolution", "3840 x 2160, 60Hz"], ["Processor", "α5 AI Processor 4K Gen6"], ["Ports", "3x HDMI, 2x USB, Wi-Fi, Bluetooth"]],
  },
  {
    slug: "jbl-go-4-speaker",
    name: "JBL Go 4 Portable Bluetooth Speaker",
    cat: "audio",
    brand: "JBL",
    price: 5999,
    compare: 6999,
    cost: 4500,
    stock: 44,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 190,
    sales: 58,
    views: 870,
    wishes: 22,
    blurb: "a pocket-sized JBL speaker with punchy Pro Sound, IP67 waterproofing and 7 hours of playtime.",
    highlights: ["JBL Pro Sound", "IP67 dust and waterproof", "Up to 7 hours playtime", "Auracast multi-speaker pairing"],
    specs: [["Output", "4.2W RMS"], ["Battery", "Up to 7 hours"], ["Water resistance", "IP67"], ["Connectivity", "Bluetooth 5.3, USB-C"]],
  },
  {
    slug: "sony-wh-ch720n-headphones",
    name: "Sony WH-CH720N Wireless Noise-Cancelling Headphones",
    cat: "audio",
    brand: "Sony",
    price: 13999,
    compare: 16999,
    cost: 10800,
    stock: 22,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 192,
    sales: 27,
    views: 980,
    wishes: 31,
    blurb: "lightweight wireless headphones with Sony's noise cancelling, 35-hour battery and multipoint Bluetooth.",
    highlights: ["Active noise cancellation", "Up to 35 hours battery life", "Multipoint Bluetooth connection", "Only 192g — comfortable all day"],
    specs: [["Type", "Over-ear wireless"], ["Battery", "Up to 35 hours (ANC on)"], ["Charging", "USB-C, 3 min = 1 hour playback"], ["Weight", "192g"]],
  },
  {
    slug: "oraimo-freepods-4",
    name: "Oraimo FreePods 4 ANC Earbuds",
    cat: "audio",
    brand: "Oraimo",
    price: 4499,
    compare: 5499,
    cost: 3100,
    stock: 55,
    warranty: 12,
    weight: 50,
    sales: 112,
    views: 1520,
    wishes: 34,
    blurb: "true wireless earbuds with active noise cancellation, ENC calls and a pocket charging case.",
    highlights: ["Active noise cancellation up to 30dB", "4-mic ENC clear calls", "Up to 35 hours total playtime", "IPX5 water resistance"],
    specs: [["Type", "True wireless in-ear"], ["Battery", "5h buds + 30h case"], ["Noise cancelling", "ANC + Transparency mode"], ["Charging", "USB-C"]],
  },
  {
    slug: "anker-soundcore-life-q30",
    name: "Anker Soundcore Life Q30 Hybrid ANC Headphones",
    cat: "audio",
    brand: "Anker",
    price: 8999,
    compare: 10999,
    cost: 6700,
    stock: 26,
    warranty: 18,
    weight: 260,
    sales: 36,
    views: 720,
    wishes: 19,
    blurb: "over-ear headphones with hybrid active noise cancellation, Hi-Res audio and a 40-hour battery.",
    highlights: ["Hybrid ANC with 3 modes", "40-hour playtime (ANC on)", "Hi-Res certified sound", "Memory foam ear cups"],
    specs: [["Type", "Over-ear wireless"], ["Battery", "40 hours ANC on / 60 hours off"], ["Drivers", "40mm dynamic"], ["Connectivity", "Bluetooth 5.0, AUX"]],
  },

  // ── Home Appliances ─────────────────────────────────────────────────────────
  {
    slug: "lg-190l-double-door-fridge",
    name: "LG 190L Double-Door Fridge GL-S292RPZX",
    cat: "fridges",
    brand: "LG",
    price: 64999,
    compare: 72999,
    cost: 48500,
    stock: 7,
    warranty: 24,
    weight: 52000,
    shipping: "HEAVY",
    featured: true,
    sales: 13,
    views: 1130,
    wishes: 28,
    blurb: "a 190-litre double-door refrigerator with Smart Inverter compressor, large vegetable box and 2-litre bottle storage.",
    highlights: ["190L gross capacity", "Smart Inverter Compressor — 10 year warranty", "Toughened glass shelves", "Humidity-controlled vegetable box"],
    specs: [["Capacity", "190L (150L net)"], ["Type", "Double door, top freezer"], ["Compressor", "Smart Inverter"], ["Dimensions", "555 x 1445 x 585 mm"]],
  },
  {
    slug: "ramtons-6kg-twin-tub-washer",
    name: "Ramtons 6kg Twin-Tub Washing Machine",
    cat: "washing-machines",
    brand: "Ramtons",
    price: 27999,
    compare: 31999,
    cost: 21500,
    stock: 10,
    source: "SUPPLIER",
    supplier: "mavuno",
    warranty: 12,
    weight: 23000,
    shipping: "HEAVY",
    sales: 18,
    views: 690,
    wishes: 14,
    blurb: "a practical 6kg twin-tub washer with a powerful wash motor and separate spin dryer — ideal for family homes and rentals.",
    highlights: ["6kg washing capacity", "Separate spin-dry tub", "3 wash programmes", "Energy-efficient 280W motor"],
    specs: [["Capacity", "6kg"], ["Type", "Twin tub, semi-automatic"], ["Power", "280W wash / 125W spin"], ["Body", "Durable polypropylene"]],
  },
  {
    slug: "bruhm-5-5l-air-fryer",
    name: "Bruhm 5.5L Digital Air Fryer",
    cat: "small-appliances",
    brand: "Bruhm",
    price: 12999,
    compare: 15999,
    cost: 9300,
    stock: 28,
    source: "SUPPLIER",
    supplier: "mavuno",
    warranty: 12,
    weight: 4600,
    featured: true,
    sales: 47,
    views: 1340,
    wishes: 35,
    blurb: "cook crispy favourites with up to 85% less oil — 5.5L basket, 8 presets and a digital touch panel.",
    highlights: ["5.5L family-size basket", "8 one-touch cooking presets", "Digital timer & temperature control", "Uses up to 85% less oil"],
    specs: [["Capacity", "5.5 litres"], ["Power", "1700W"], ["Temperature", "80–200°C"], ["Timer", "60 minutes"]],
  },
  {
    slug: "ramtons-1-7l-electric-kettle",
    name: "Ramtons 1.7L Cordless Electric Kettle",
    cat: "kettles-blenders",
    brand: "Ramtons",
    price: 2499,
    compare: 2999,
    cost: 1500,
    stock: 80,
    warranty: 12,
    weight: 1000,
    sales: 134,
    views: 1410,
    wishes: 12,
    blurb: "a fast-boiling 1.7-litre kettle with auto shut-off and boil-dry protection.",
    highlights: ["1.7L capacity", "2000W rapid boil", "Auto shut-off & boil-dry protection", "360° cordless swivel base"],
    specs: [["Capacity", "1.7L"], ["Power", "2000W"], ["Body", "Stainless steel inner, plastic outer"]],
  },
  {
    slug: "mika-2l-blender",
    name: "Mika 2L Glass Jar Blender with Grinder",
    cat: "kettles-blenders",
    brand: "Mika",
    price: 6999,
    compare: 8499,
    cost: 5100,
    stock: 33,
    warranty: 12,
    weight: 3100,
    sales: 61,
    views: 830,
    wishes: 16,
    blurb: "a 500W blender with a 2-litre glass jar and a dry grinding mill for spices and nuts.",
    highlights: ["2L heavy-duty glass jar", "Separate grinding mill", "2 speeds + pulse function", "Stainless steel blades"],
    specs: [["Power", "500W"], ["Jar", "2L glass + 0.5L grinder"], ["Speeds", "2 + pulse"]],
  },
  {
    slug: "von-hot-and-cold-water-dispenser",
    name: "Von Hot & Cold Water Dispenser",
    cat: "small-appliances",
    brand: "Von",
    price: 22999,
    compare: 26999,
    cost: 17500,
    stock: 8,
    source: "SUPPLIER",
    supplier: "mavuno",
    warranty: 12,
    weight: 12000,
    shipping: "HEAVY",
    sales: 10,
    views: 420,
    wishes: 7,
    blurb: "an office and home water dispenser with hot, cold and normal taps plus a bottom-loading cabinet.",
    highlights: ["Hot, cold and normal water taps", "2L hot & 3L cold tanks", "Child-safety hot tap", "Bottom-loading bottle cabinet"],
    specs: [["Tanks", "2L hot / 3L cold"], ["Cooling power", "75W"], ["Heating power", "550W"], ["Compatible bottles", "Standard 20L"]],
  },
  {
    slug: "sunshine-7-piece-cookware-set",
    name: "Sunshine 7-Piece Non-Stick Cookware Set",
    cat: "cookware",
    brand: "Sunshine",
    price: 8999,
    compare: 10999,
    cost: 6200,
    stock: 25,
    source: "SUPPLIER",
    supplier: "mavuno",
    warranty: 6,
    weight: 5200,
    sales: 39,
    views: 620,
    wishes: 13,
    blurb: "a complete seven-piece non-stick set with glass lids and bakelite handles for everyday cooking.",
    highlights: ["7 pieces: stockpot, saucepans, frying pan & lids", "Durable non-stick coating", "Tempered glass lids", "Heat-resistant bakelite handles"],
    specs: [["Pieces", "7"], ["Coating", "Non-stick"], ["Base", "Pressed aluminium"], ["Cooktop", "Gas & electric (not induction)"]],
  },
  {
    slug: "tenda-2mp-wifi-security-camera",
    name: "Tenda 2MP Wi-Fi Smart Security Camera",
    cat: "security-cameras",
    brand: "Tenda",
    price: 4499,
    compare: 5499,
    cost: 2900,
    stock: 40,
    warranty: 12,
    weight: 260,
    sales: 52,
    views: 760,
    wishes: 20,
    blurb: "a pan-tilt indoor camera with crisp 2MP video, night vision, motion alerts and two-way audio via the app.",
    highlights: ["1080p Full HD video", "360° pan & 110° tilt", "Smart motion detection alerts", "Two-way audio & night vision"],
    specs: [["Resolution", "2MP (1920 x 1080)"], ["Night vision", "Up to 10m smart IR"], ["Storage", "microSD up to 256GB + cloud"], ["Connectivity", "Wi-Fi 2.4GHz"]],
  },
  {
    slug: "tuya-16a-smart-plug",
    name: "Tuya 16A Wi-Fi Smart Plug (Energy Monitor)",
    cat: "smart-lighting",
    brand: "Tuya",
    price: 1799,
    compare: 2299,
    cost: 950,
    stock: 90,
    warranty: 12,
    weight: 110,
    sales: 83,
    views: 640,
    wishes: 24,
    blurb: "turn any appliance smart — schedule it, control it from your phone and track its energy use.",
    highlights: ["16A high-power rating", "Energy usage monitoring", "Works with Google Home & Alexa", "Timers and schedules"],
    specs: [["Max load", "16A / 3680W"], ["Connectivity", "Wi-Fi 2.4GHz"], ["App", "Tuya Smart / Smart Life"]],
  },
  {
    slug: "eufy-2k-video-doorbell",
    name: "Eufy 2K Wi-Fi Video Doorbell",
    cat: "security-cameras",
    brand: "Eufy",
    price: 15999,
    compare: 18999,
    cost: 11500,
    stock: 12,
    warranty: 12,
    weight: 350,
    sales: 8,
    views: 380,
    wishes: 10,
    blurb: "answer your door from anywhere with 2K video, head-to-toe view, AI human detection and a built-in chime.",
    highlights: ["2K HD video with head-to-toe view", "AI human & motion detection", "Two-way audio", "Local storage included — no monthly fees"],
    specs: [["Resolution", "2K (2560 x 1920)"], ["Power", "Wired or battery (6 months)"], ["Storage", "Local microSD (up to 128GB)"], ["Connectivity", "Wi-Fi 2.4GHz"]],
  },

  // ── Sneakers & Footwear ─────────────────────────────────────────────────────
  {
    slug: "nike-air-force-1-07-white",
    name: "Nike Air Force 1 '07 — White",
    cat: "mens-sneakers",
    brand: "Nike",
    price: 13499,
    compare: 15999,
    cost: 9800,
    stock: 15,
    source: "SUPPLIER",
    supplier: "kicks254",
    warranty: 0,
    weight: 1250,
    featured: true,
    sales: 37,
    views: 2310,
    wishes: 96,
    blurb: "the timeless all-white leather classic with Air cushioning underfoot for everyday comfort.",
    highlights: ["Full-grain leather upper", "Nike Air cushioning", "Classic rubber cupsole", "Style code: CW2288-111"],
    specs: [["Upper", "Leather"], ["Sole", "Rubber cupsole with Air unit"], ["Fit", "True to size"], ["Style code", "CW2288-111"]],
    variants: [
      { name: "EU 40", options: [["Size", "EU 40"]], price: 13499, compare: 15999, cost: 9800, stock: 3 },
      { name: "EU 41", options: [["Size", "EU 41"]], price: 13499, compare: 15999, cost: 9800, stock: 3 },
      { name: "EU 42", options: [["Size", "EU 42"]], price: 13499, compare: 15999, cost: 9800, stock: 4 },
      { name: "EU 43", options: [["Size", "EU 43"]], price: 13499, compare: 15999, cost: 9800, stock: 3 },
      { name: "EU 44", options: [["Size", "EU 44"]], price: 13499, compare: 15999, cost: 9800, stock: 2 },
    ],
  },
  {
    slug: "adidas-ultraboost-light",
    name: "Adidas Ultraboost Light Running Shoes",
    cat: "mens-sneakers",
    brand: "Adidas",
    price: 18999,
    compare: 21999,
    cost: 14200,
    stock: 8,
    source: "SUPPLIER",
    supplier: "kicks254",
    warranty: 0,
    weight: 1050,
    sales: 21,
    views: 980,
    wishes: 44,
    blurb: "responsive daily running shoes with Light BOOST midsole and a breathable Primeknit upper.",
    highlights: ["Light BOOST midsole — 30% lighter", "Primeknit+ adaptive upper", "Continental™ rubber outsole", "Ideal for road running & gym"],
    specs: [["Upper", "Primeknit+"], ["Midsole", "Light BOOST"], ["Outsole", "Continental rubber"], ["Drop", "10mm"]],
    variants: [
      { name: "EU 41 — Core Black", options: [["Size", "EU 41"], ["Colour", "Core Black"]], price: 18999, compare: 21999, cost: 14200, stock: 2 },
      { name: "EU 42 — Core Black", options: [["Size", "EU 42"], ["Colour", "Core Black"]], price: 18999, compare: 21999, cost: 14200, stock: 2 },
      { name: "EU 43 — Core Black", options: [["Size", "EU 43"], ["Colour", "Core Black"]], price: 18999, compare: 21999, cost: 14200, stock: 2 },
      { name: "EU 44 — Core Black", options: [["Size", "EU 44"], ["Colour", "Core Black"]], price: 18999, compare: 21999, cost: 14200, stock: 2 },
    ],
  },
  {
    slug: "puma-rs-x-efekt",
    name: "Puma RS-X Efekt Sneakers",
    cat: "mens-sneakers",
    brand: "Puma",
    price: 11999,
    compare: 14499,
    cost: 8700,
    stock: 11,
    source: "SUPPLIER",
    supplier: "kicks254",
    warranty: 0,
    weight: 1180,
    sales: 16,
    views: 720,
    wishes: 26,
    blurb: "chunky retro-futuristic sneakers with RS foam cushioning and bold layered panels.",
    highlights: ["RS (Running System) cushioning", "Mesh, suede and synthetic upper", "Chunky retro silhouette", "Rubber traction outsole"],
    specs: [["Upper", "Mesh, suede & synthetic"], ["Midsole", "RS foam"], ["Outsole", "Rubber"]],
  },
  {
    slug: "new-balance-574-grey",
    name: "New Balance 574 Core — Grey",
    cat: "womens-sneakers",
    brand: "New Balance",
    price: 12999,
    compare: 15499,
    cost: 9400,
    stock: 10,
    source: "SUPPLIER",
    supplier: "kicks254",
    warranty: 0,
    weight: 980,
    sales: 19,
    views: 860,
    wishes: 39,
    blurb: "the iconic 574 silhouette in classic grey suede and mesh with ENCAP cushioning.",
    highlights: ["Suede and mesh upper", "ENCAP midsole cushioning", "Classic grey colourway", "Durable rubber outsole"],
    specs: [["Upper", "Suede & mesh"], ["Midsole", "ENCAP"], ["Style", "ML574EVG"]],
  },
  {
    slug: "converse-chuck-70-low",
    name: "Converse Chuck 70 Low Top — Black",
    cat: "womens-sneakers",
    brand: "Converse",
    price: 9499,
    compare: 11499,
    cost: 6700,
    stock: 15,
    source: "SUPPLIER",
    supplier: "kicks254",
    warranty: 0,
    weight: 980,
    sales: 23,
    views: 690,
    wishes: 28,
    blurb: "premium canvas high-top heritage with a thicker rubber sole and vintage styling.",
    highlights: ["12oz organic canvas upper", "Higher rubber foxing and glossy toe cap", "OrthoLite cushioning", "Iconic Chuck Taylor ankle patch"],
    specs: [["Upper", "Organic canvas"], ["Sole", "Rubber"], ["Style code", "162058C"]],
    variants: [
      { name: "EU 38", options: [["Size", "EU 38"]], price: 9499, compare: 11499, cost: 6700, stock: 3 },
      { name: "EU 39", options: [["Size", "EU 39"]], price: 9499, compare: 11499, cost: 6700, stock: 3 },
      { name: "EU 40", options: [["Size", "EU 40"]], price: 9499, compare: 11499, cost: 6700, stock: 3 },
      { name: "EU 41", options: [["Size", "EU 41"]], price: 9499, compare: 11499, cost: 6700, stock: 3 },
      { name: "EU 42", options: [["Size", "EU 42"]], price: 9499, compare: 11499, cost: 6700, stock: 3 },
    ],
  },
  {
    slug: "vans-old-skool-classic",
    name: "Vans Old Skool Classic Sneakers",
    cat: "mens-sneakers",
    brand: "Vans",
    price: 8499,
    compare: 9999,
    cost: 5900,
    stock: 20,
    warranty: 0,
    weight: 1050,
    sales: 31,
    views: 820,
    wishes: 30,
    blurb: "the original side-stripe skate shoe with durable canvas and suede uppers and padded collars.",
    highlights: ["Low-top lace-up silhouette", "Durable canvas & suede upper", "Signature side stripe", "Padded collar and supportive insole"],
    specs: [["Upper", "Canvas & suede"], ["Sole", "Vulcanised rubber waffle"], ["Style code", "VN000D3HY28"]],
  },

  // ── Fashion & Accessories ───────────────────────────────────────────────────
  {
    slug: "nike-heritage-2-0-backpack",
    name: "Nike Heritage 2.0 Backpack (25L)",
    cat: "bags-backpacks",
    brand: "Nike",
    price: 5499,
    compare: 6499,
    cost: 3800,
    stock: 26,
    warranty: 0,
    weight: 460,
    sales: 28,
    views: 540,
    wishes: 17,
    blurb: "a clean everyday backpack with a padded laptop sleeve, zip pockets and adjustable straps.",
    highlights: ["25L main compartment", "Padded sleeve fits most 15\" laptops", "Front zip pocket with organiser", "Durable 600D polyester"],
    specs: [["Capacity", "25L"], ["Dimensions", "45 x 30 x 18 cm"], ["Laptop", "Up to 15\""]],
  },
  {
    slug: "casio-vintage-digital-watch",
    name: "Casio Vintage Digital Watch A168WA",
    cat: "watches-jewellery",
    brand: "Casio",
    price: 4999,
    compare: 5999,
    cost: 3500,
    stock: 30,
    warranty: 12,
    weight: 90,
    sales: 34,
    views: 610,
    wishes: 22,
    blurb: "the retro stainless-steel digital watch with seven-year battery, stopwatch and microlight.",
    highlights: ["Classic vintage digital display", "Stainless steel band", "Approx. 7-year battery life", "Daily alarm, stopwatch & microlight"],
    specs: [["Case", "Resin / chrome-plated"], ["Band", "Stainless steel"], ["Water resistance", "Splash resistant"], ["Battery", "CR2016 (~7 years)"]],
  },
  {
    slug: "levis-classic-denim-jacket",
    name: "Levi's Classic Denim Trucker Jacket",
    cat: "mens-fashion",
    brand: "Levi's",
    price: 7999,
    compare: 9999,
    cost: 5400,
    stock: 18,
    warranty: 0,
    weight: 900,
    sales: 15,
    views: 480,
    wishes: 19,
    blurb: "the original denim jacket with a timeless fit, button front and chest flap pockets.",
    highlights: ["100% cotton denim", "Classic trucker fit", "Button-front closure", "Chest flap pockets and adjustable hem tabs"],
    specs: [["Material", "100% cotton denim"], ["Fit", "Regular trucker"], ["Care", "Machine wash cold"]],
  },
  {
    slug: "zara-floral-maxi-dress",
    name: "Zara Floral Print Maxi Dress",
    cat: "womens-fashion",
    brand: "Zara",
    price: 6499,
    compare: 7999,
    cost: 4300,
    stock: 22,
    warranty: 0,
    weight: 420,
    sales: 17,
    views: 590,
    wishes: 24,
    blurb: "a breezy flowing maxi dress with a vibrant floral print and adjustable straps.",
    highlights: ["Flowing A-line silhouette", "Adjustable spaghetti straps", "Vibrant floral print", "Lightweight woven fabric"],
    specs: [["Material", "100% viscose"], ["Length", "Maxi"], ["Care", "Hand wash"]],
  },

  // ── Office & Productivity ───────────────────────────────────────────────────
  {
    slug: "ergopro-mesh-office-chair",
    name: "ErgoPro Mesh Executive Office Chair",
    cat: "office-chairs",
    brand: "ErgoPro",
    price: 16999,
    compare: 19999,
    cost: 12000,
    stock: 15,
    warranty: 12,
    weight: 14000,
    shipping: "HEAVY",
    sales: 16,
    views: 530,
    wishes: 14,
    blurb: "an ergonomic breathable mesh chair with lumbar support, adjustable headrest and 360° swivel.",
    highlights: ["Breathable mesh back & seat", "Adjustable lumbar support and headrest", "Height-adjustable gas lift", "Weight capacity 120kg"],
    specs: [["Material", "Mesh + nylon frame"], ["Max load", "120kg"], ["Adjustment", "Height, tilt, headrest"], ["Base", "Chrome 5-star with castors"]],
  },
  {
    slug: "oxford-a4-notebooks-3-pack",
    name: "Oxford Hardcover A4 Notebooks — Pack of 3",
    cat: "stationery",
    brand: "Oxford",
    price: 1299,
    compare: 1699,
    cost: 640,
    stock: 140,
    warranty: 0,
    weight: 1100,
    sales: 76,
    views: 420,
    wishes: 8,
    blurb: "three durable hardcover A4 notebooks with 240 pages each — ideal for school, campus and the office.",
    highlights: ["Pack of 3 hardcover notebooks", "240 ruled pages each", "80gsm quality paper", "Elastic closure band and ribbon marker"],
    specs: [["Size", "A4 (210 x 297 mm)"], ["Pages", "240 per book"], ["Ruling", "Ruled"]],
  },
  {
    slug: "canon-pixma-g3430-printer",
    name: "Canon PIXMA G3430 All-in-One Ink Tank Printer",
    cat: "printers",
    brand: "Canon",
    price: 28999,
    compare: 32999,
    cost: 24500,
    stock: 11,
    source: "SUPPLIER",
    supplier: "sokoni",
    warranty: 12,
    weight: 6400,
    shipping: "HEAVY",
    sales: 13,
    views: 450,
    wishes: 6,
    blurb: "a refillable ink tank printer with print, scan, copy and Wi-Fi — thousands of pages from one set of inks.",
    highlights: ["Print, scan & copy", "Wi-Fi & mobile printing", "High-yield refillable ink tanks", "Up to 11 ipm monochrome printing"],
    specs: [["Functions", "Print, scan, copy"], ["Connectivity", "Wi-Fi, USB"], ["Print speed", "11 ipm black / 6 ipm colour"], ["ADF", "Yes"]],
  },

  // ── Gaming & Entertainment ──────────────────────────────────────────────────
  {
    slug: "ps5-slim-digital-1tb",
    name: "Sony PlayStation 5 Slim Digital Edition (1TB)",
    cat: "consoles",
    brand: "Sony",
    price: 74999,
    compare: 84999,
    cost: 63500,
    stock: 4,
    warranty: 12,
    weight: 3200,
    featured: true,
    sales: 7,
    views: 1890,
    wishes: 64,
    blurb: "the slimmer PS5 Digital Edition with 1TB storage, 4K gaming up to 120fps and an ultra-high-speed SSD.",
    highlights: ["1TB SSD storage", "4K gaming up to 120fps", "DualSense haptic feedback support", "Slimmer, lighter design"],
    specs: [["Storage", "1TB custom NVMe SSD"], ["Optical drive", "Digital only (no disc drive)"], ["Resolution", "Up to 4K @ 120Hz / 8K"], ["Included", "1x DualSense controller"]],
  },
  {
    slug: "dualsense-wireless-controller",
    name: "Sony DualSense Wireless Controller — White",
    cat: "gaming-accessories",
    brand: "Sony",
    price: 10999,
    compare: 12999,
    cost: 8600,
    stock: 20,
    source: "SUPPLIER",
    supplier: "pixelpoint",
    warranty: 6,
    weight: 280,
    sales: 22,
    views: 640,
    wishes: 18,
    blurb: "the PS5 controller with haptic feedback, adaptive triggers and a built-in microphone.",
    highlights: ["Haptic feedback & adaptive triggers", "Built-in microphone and headphone jack", "Rechargeable battery", "Works with PS5 & PC"],
    specs: [["Connectivity", "Bluetooth 5.1 / USB-C"], ["Battery", "1,560mAh"], ["Compatibility", "PS5, PC"]],
  },
  {
    slug: "logitech-g502-hero-mouse",
    name: "Logitech G502 HERO Gaming Mouse",
    cat: "gaming-accessories",
    brand: "Logitech",
    price: 6499,
    compare: 7999,
    cost: 4700,
    stock: 34,
    source: "SUPPLIER",
    supplier: "pixelpoint",
    warranty: 24,
    weight: 121,
    sales: 40,
    views: 720,
    wishes: 21,
    blurb: "a legendary wired gaming mouse with the HERO 25K sensor, 11 programmable buttons and tunable weights.",
    highlights: ["HERO 25K optical sensor (25,600 DPI)", "11 programmable buttons", "Adjustable weight system", "LIGHTSYNC RGB"],
    specs: [["Sensor", "HERO 25K"], ["Max DPI", "25,600"], ["Buttons", "11 programmable"], ["Connection", "USB wired"]],
  },
  {
    slug: "xbox-series-s-512gb",
    name: "Xbox Series S 512GB Console",
    cat: "consoles",
    brand: "Microsoft",
    price: 52999,
    compare: 59999,
    cost: 44500,
    stock: 5,
    warranty: 12,
    weight: 1920,
    sales: 6,
    views: 640,
    wishes: 18,
    blurb: "the compact all-digital next-gen Xbox with 1440p gaming up to 120fps and ultra-fast load times.",
    highlights: ["512GB custom NVMe SSD", "Up to 1440p at 120fps", "Quick Resume for multiple games", "Compact all-digital design"],
    specs: [["Storage", "512GB NVMe SSD"], ["Resolution", "Up to 1440p @ 120fps"], ["Optical drive", "None — digital only"], ["Included", "1x wireless controller"]],
  },

  // ── Beauty & Personal Care ──────────────────────────────────────────────────
  {
    slug: "cerave-moisturising-lotion-473ml",
    name: "CeraVe Moisturising Lotion 473ml",
    cat: "skincare-grooming",
    brand: "CeraVe",
    price: 3499,
    compare: 4299,
    cost: 2450,
    stock: 50,
    warranty: 0,
    weight: 520,
    sales: 64,
    views: 580,
    wishes: 21,
    blurb: "a lightweight, fragrance-free daily moisturiser with 3 essential ceramides and hyaluronic acid.",
    highlights: ["Developed with dermatologists", "3 essential ceramides + hyaluronic acid", "Fragrance-free, non-comedogenic", "MVE Technology for 24-hour hydration"],
    specs: [["Volume", "473ml"], ["Skin type", "Normal to dry"], ["Key ingredients", "Ceramides, hyaluronic acid"]],
  },
  {
    slug: "remington-ceramic-hair-straightener",
    name: "Remington Ceramic Hair Straightener",
    cat: "hair-styling",
    brand: "Remington",
    price: 4499,
    compare: 5499,
    cost: 3000,
    stock: 28,
    warranty: 12,
    weight: 380,
    sales: 26,
    views: 430,
    wishes: 16,
    blurb: "floating ceramic plates that glide through hair for a smooth finish with adjustable heat up to 215°C.",
    highlights: ["Floating ceramic plates", "Variable heat 150–215°C", "Fast 30-second heat-up", "Worldwide voltage & auto shut-off"],
    specs: [["Plates", "Ceramic, 110mm"], ["Heat settings", "Variable up to 215°C"], ["Power", "45W"]],
  },
  {
    slug: "nivea-men-deep-clean-face-wash",
    name: "Nivea Men Deep Clean Face Wash 100ml",
    cat: "skincare-grooming",
    brand: "Nivea",
    price: 1099,
    compare: 1399,
    cost: 620,
    stock: 75,
    warranty: 0,
    weight: 140,
    sales: 58,
    views: 320,
    wishes: 6,
    blurb: "a deep-cleaning face wash with black charcoal that removes excess oil and dirt without drying skin.",
    highlights: ["With black charcoal & magnolia extract", "Removes oil and impurities", "For oily to normal skin", "Dermatologically tested"],
    specs: [["Volume", "100ml"], ["Skin type", "Oily to normal"]],
  },

  // ── Sports & Outdoor ────────────────────────────────────────────────────────
  {
    slug: "adjustable-dumbbell-set-20kg",
    name: "PowerFit Adjustable Dumbbell Set (20kg Pair)",
    cat: "fitness-equipment",
    brand: "PowerFit",
    price: 8999,
    compare: 10999,
    cost: 6100,
    stock: 18,
    warranty: 6,
    weight: 20000,
    shipping: "HEAVY",
    sales: 22,
    views: 390,
    wishes: 12,
    blurb: "a pair of adjustable dumbbells with chrome bars and weight plates — a full home gym in one box.",
    highlights: ["20kg total weight (10kg per dumbbell)", "Chrome knurled bars", "Spin-lock collars", "Includes exercise guide"],
    specs: [["Total weight", "20kg"], ["Plates", "4x 2.5kg, 4x 1.25kg, 4x 0.5kg"], ["Bar", "Chrome, 35cm"]],
  },
  {
    slug: "lotus-tpe-yoga-mat-6mm",
    name: "Lotus Anti-Slip TPE Yoga Mat 6mm",
    cat: "fitness-equipment",
    brand: "Lotus",
    price: 2499,
    compare: 2999,
    cost: 1350,
    stock: 42,
    warranty: 0,
    weight: 950,
    sales: 38,
    views: 360,
    wishes: 9,
    blurb: "a cushioned, non-slip TPE mat for yoga, pilates and home workouts with a carry strap.",
    highlights: ["6mm cushioned thickness", "Non-slip textured surface", "Eco-friendly TPE material", "Carry strap included"],
    specs: [["Dimensions", "183 x 61 cm"], ["Thickness", "6mm"], ["Material", "TPE"]],
  },
  {
    slug: "highland-4-person-dome-tent",
    name: "Highland 4-Person Dome Tent",
    cat: "outdoor-camping",
    brand: "Highland",
    price: 9999,
    compare: 12499,
    cost: 6800,
    stock: 16,
    warranty: 6,
    weight: 3800,
    sales: 11,
    views: 440,
    wishes: 13,
    blurb: "a spacious dome tent with a waterproof flysheet, mesh windows and quick-fit fibreglass poles.",
    highlights: ["Sleeps 4 people comfortably", "Waterproof 2000mm flysheet", "Quick-fit fibreglass poles", "Carry bag included"],
    specs: [["Capacity", "4 persons"], ["Dimensions", "240 x 210 x 130 cm"], ["Waterproof rating", "2000mm"], ["Weight", "3.8kg"]],
  },
  {
    slug: "freshlife-vacuum-flask-1l",
    name: "Freshlife Stainless Steel Vacuum Flask 1L",
    cat: "outdoor-camping",
    brand: "Highland",
    price: 1999,
    compare: 2499,
    cost: 1100,
    stock: 64,
    warranty: 6,
    weight: 560,
    sales: 47,
    views: 340,
    wishes: 7,
    blurb: "a double-walled 1-litre flask that keeps drinks hot or cold for up to 12 hours.",
    highlights: ["1L capacity", "Keeps drinks hot or cold up to 12 hours", "Food-grade stainless steel", "Leak-proof lid with cup"],
    specs: [["Capacity", "1 litre"], ["Material", "304 stainless steel"], ["Retention", "Up to 12 hours"]],
  },

  // ── Extra states for admin demos ────────────────────────────────────────────
  {
    slug: "samsung-1-5hp-inverter-air-conditioner",
    name: "Samsung 1.5HP Inverter Air Conditioner",
    cat: "small-appliances",
    brand: "Samsung",
    price: 62999,
    compare: 69999,
    cost: 52000,
    stock: 6,
    warranty: 24,
    weight: 42000,
    shipping: "HEAVY",
    status: "DRAFT",
    blurb: "an energy-saving 1.5HP inverter split air conditioner with fast cooling and a Digital Inverter Boost compressor.",
    highlights: ["1.5HP cooling capacity", "Digital Inverter Boost compressor", "Energy-saving mode", "Dual protection against voltage fluctuations"],
    specs: [["Capacity", "1.5HP (12,000 BTU)"], ["Technology", "Digital Inverter"], ["Noise level", "Low noise indoor unit"], ["Warranty", "24 months"]],
  },
  {
    slug: "nunix-2l-digital-air-fryer",
    name: "Nunix 2L Compact Air Fryer",
    cat: "small-appliances",
    brand: "Bruhm",
    price: 14999,
    compare: 17999,
    cost: 10800,
    stock: 12,
    source: "SUPPLIER",
    supplier: "mavuno",
    warranty: 12,
    weight: 3500,
    status: "PENDING_REVIEW",
    blurb: "a compact 2-litre air fryer ideal for singles and small families, with adjustable temperature and a 30-minute timer.",
    highlights: ["2L capacity", "Adjustable temperature up to 200°C", "30-minute timer", "Dishwasher-safe basket"],
    specs: [["Capacity", "2L"], ["Power", "1000W"], ["Timer", "30 minutes"]],
  },
  {
    slug: "air-jordan-1-mid-mens",
    name: "Air Jordan 1 Mid (Men's)",
    cat: "mens-sneakers",
    brand: "Nike",
    price: 16999,
    compare: 19999,
    cost: 12500,
    stock: 8,
    source: "SUPPLIER",
    supplier: "kicks254",
    warranty: 0,
    weight: 1300,
    status: "PENDING_REVIEW",
    blurb: "an iconic mid-top basketball silhouette in full-grain leather with Air-Sole cushioning and a classic winged logo.",
    highlights: ["Full-grain leather upper", "Air-Sole unit cushioning", "Classic Wings logo", "Rubber cupsole"],
    specs: [["Upper", "Leather"], ["Midsole", "Encapsulated Air-Sole"], ["Style", "554724-092"]],
  },
  {
    slug: "beats-solo-4-wireless-headphones",
    name: "Beats Solo 4 Wireless Headphones",
    cat: "audio",
    brand: "Sony",
    price: 24999,
    compare: 28999,
    cost: 19500,
    stock: 0,
    warranty: 12,
    weight: 217,
    status: "DISABLED",
    blurb: "on-ear wireless headphones with Apple and Android compatibility, personalised spatial audio and up to 50 hours of battery.",
    highlights: ["Up to 50 hours battery", "Personalised Spatial Audio", "Fast Fuel: 10 min = 5 hours", "USB-C & 3.5mm"],
    specs: [["Type", "On-ear wireless"], ["Battery", "Up to 50 hours"], ["Weight", "217g"]],
  },
];

// ── Kenya delivery zones: [county, baseFeeKes, perKgKes, etaMinH, etaMaxH, codAllowed, towns] ──
export type ZoneRow = [string, number, number, number, number, boolean, string[]];

export const KENYA_ZONES: ZoneRow[] = [
  ["Nairobi", 199, 30, 4, 24, true, ["Nairobi CBD", "Westlands", "Kilimani", "Karen", "Embakasi", "Kasarani", "Ruaka", "Kitengela Road"]],
  ["Kiambu", 249, 30, 12, 36, true, ["Thika", "Ruiru", "Juja", "Kikuyu", "Limuru", "Kiambu Town"]],
  ["Machakos", 299, 35, 12, 36, true, ["Machakos Town", "Athi River", "Mlolongo", "Syokimau", "Kangundo"]],
  ["Kajiado", 299, 35, 12, 36, true, ["Ngong", "Rongai", "Kitengela", "Ongata Rongai", "Kajiado Town"]],
  ["Mombasa", 349, 45, 24, 48, true, ["Mombasa CBD", "Nyali", "Bamburi", "Likoni", "Mtwapa", "Changamwe"]],
  ["Kisumu", 399, 50, 24, 48, true, ["Kisumu CBD", "Milimani", "Mamboleo", "Kondele", "Ahero", "Maseno"]],
  ["Nakuru", 349, 45, 24, 48, true, ["Nakuru CBD", "Naivasha", "Gilgil", "Nakuru East", "Njoro"]],
  ["Uasin Gishu", 399, 50, 24, 48, true, ["Eldoret Town", "Kapsoya", "Langas", "Pioneer", "Burnt Forest"]],
  ["Nyeri", 349, 45, 24, 48, true, ["Nyeri Town", "Karatina", "Othaya", "Mweiga"]],
  ["Meru", 399, 50, 24, 72, true, ["Meru Town", "Maua", "Nkubu", "Timau"]],
  ["Embu", 349, 45, 24, 72, true, ["Embu Town", "Runyenjes", "Siakago", "Manyatta"]],
  ["Kirinyaga", 349, 45, 24, 72, true, ["Kerugoya", "Kutus", "Sagana", "Kagio"]],
  ["Murang'a", 349, 45, 24, 48, true, ["Murang'a Town", "Kenol", "Kangema", "Maragua"]],
  ["Nyandarua", 399, 50, 24, 72, true, ["Ol Kalou", "Nyahururu", "Engineer", "Ndaragwa"]],
  ["Tharaka-Nithi", 449, 55, 36, 72, true, ["Chuka", "Kathwana", "Mitheru"]],
  ["Kitui", 449, 55, 36, 72, false, ["Kitui Town", "Mwingi", "Matinyani", "Zombe"]],
  ["Makueni", 399, 50, 24, 72, true, ["Wote", "Makindu", "Kibwezi", "Sultan Hamud"]],
  ["Kilifi", 399, 50, 36, 72, true, ["Kilifi Town", "Mtwapa", "Malindi", "Watamu", "Mariakani"]],
  ["Kwale", 449, 55, 36, 72, false, ["Ukunda", "Diani", "Kwale Town", "Msambweni"]],
  ["Taita Taveta", 499, 60, 48, 96, false, ["Voi", "Wundanyi", "Mwatate", "Taveta"]],
  ["Lamu", 649, 70, 48, 120, false, ["Lamu Town", "Mokowe", "Witu"]],
  ["Tana River", 599, 70, 48, 120, false, ["Hola", "Bura", "Garsen"]],
  ["Garissa", 599, 70, 48, 120, false, ["Garissa Town", "Dadaab", "Masalani"]],
  ["Wajir", 649, 75, 72, 144, false, ["Wajir Town", "Habaswein", "Tarbaj"]],
  ["Mandera", 699, 80, 72, 168, false, ["Mandera Town", "Rhamu", "El Wak"]],
  ["Marsabit", 649, 75, 72, 144, false, ["Marsabit Town", "Moyale", "Isiolo Road"]],
  ["Isiolo", 499, 60, 48, 96, false, ["Isiolo Town", "Merti", "Garbatulla"]],
  ["Samburu", 549, 65, 48, 120, false, ["Maralal", "Baragoi", "Wamba"]],
  ["Turkana", 699, 85, 72, 168, false, ["Lodwar", "Kakuma", "Kalokol"]],
  ["West Pokot", 549, 65, 48, 120, false, ["Kapenguria", "Makutano", "Ortum"]],
  ["Trans Nzoia", 449, 55, 36, 72, true, ["Kitale", "Kiminini", "Moi's Bridge"]],
  ["Elgeyo-Marakwet", 499, 60, 48, 96, false, ["Iten", "Kapsowar", "Tambach"]],
  ["Nandi", 449, 55, 36, 72, true, ["Kapsabet", "Nandi Hills", "Mosoriot"]],
  ["Baringo", 499, 60, 48, 96, false, ["Kabarnet", "Eldama Ravine", "Marigat"]],
  ["Laikipia", 399, 50, 24, 72, true, ["Nanyuki", "Nyahururu", "Rumuruti"]],
  ["Kericho", 449, 55, 36, 72, true, ["Kericho Town", "Litein", "Londiani"]],
  ["Bomet", 449, 55, 36, 72, false, ["Bomet Town", "Sotik", "Bomet East"]],
  ["Narok", 449, 55, 36, 72, false, ["Narok Town", "Ngong Hills", "Suswa"]],
  ["Kakamega", 449, 55, 36, 72, true, ["Kakamega Town", "Mumias", "Malaha"]],
  ["Vihiga", 449, 55, 36, 72, true, ["Mbale", "Chavakali", "Majengo"]],
  ["Bungoma", 449, 55, 36, 72, true, ["Bungoma Town", "Webuye", "Kimilili"]],
  ["Busia", 449, 55, 36, 72, true, ["Busia Town", "Malaba", "Port Victoria"]],
  ["Siaya", 449, 55, 36, 72, false, ["Siaya Town", "Bondo", "Ugunja"]],
  ["Homa Bay", 449, 55, 36, 72, false, ["Homa Bay Town", "Oyugis", "Kendu Bay"]],
  ["Migori", 449, 55, 36, 72, false, ["Migori Town", "Rongo", "Kehancha"]],
  ["Kisii", 449, 55, 36, 72, true, ["Kisii Town", "Kisii CBD", "Suneka"]],
  ["Nyamira", 449, 55, 36, 72, false, ["Nyamira Town", "Keroka", "Ekerenyo"]],
];

export const PICKUP_POINTS: { county: string; name: string; town: string; address: string }[] = [
  { county: "Nairobi", name: "CHAP Pickup — Bazaar Plaza", town: "Nairobi CBD", address: "Bazaar Plaza, Moi Avenue, 3rd Floor, Shop B12" },
  { county: "Nairobi", name: "CHAP Pickup — Greenspan Mall", town: "Donholm", address: "Greenspan Mall, Ground Floor, near Naivas" },
  { county: "Mombasa", name: "CHAP Pickup — Nyali Plaza", town: "Nyali", address: "Nyali Cinemax Plaza, Links Road, Shop 4" },
  { county: "Nakuru", name: "CHAP Pickup — Westside Mall", town: "Nakuru CBD", address: "Westside Mall, Kenyatta Avenue, Shop 22" },
  { county: "Kisumu", name: "CHAP Pickup — Mega Plaza", town: "Kisumu CBD", address: "Mega Plaza, Oginga Odinga Street, 2nd Floor" },
  { county: "Uasin Gishu", name: "CHAP Pickup — Zion Mall", town: "Eldoret Town", address: "Zion Mall, Kenyatta Street, Shop 15" },
];

export const FAQS: { question: string; answer: string; category: string; sortOrder: number }[] = [
  { category: "Delivery", sortOrder: 1, question: "How long does delivery take in Kenya?", answer: "Nairobi orders are typically delivered within 4–24 hours (same-day for orders placed before 12pm). Major towns such as Mombasa, Kisumu, Nakuru and Eldoret take 1–2 business days, while other counties take 2–4 business days depending on the courier schedule." },
  { category: "Delivery", sortOrder: 2, question: "Do you deliver to all 47 counties?", answer: "Yes. CHAP delivers to every county through doorstep delivery, courier partners and pickup points. Delivery fees are calculated automatically at checkout from your county's zone, the weight of your items and the delivery method you choose." },
  { category: "Delivery", sortOrder: 3, question: "Can I collect my order from a pickup point?", answer: "Yes — choose Pickup Point at checkout and select the most convenient location. You'll receive an SMS and email with the pickup details as soon as your parcel is ready. Pickup is free or discounted in most towns." },
  { category: "Payments", sortOrder: 1, question: "How do I pay with M-Pesa?", answer: "Choose M-Pesa at checkout, enter your Safaricom number and we'll send an STK Push prompt to your phone. Enter your M-Pesa PIN to complete payment. Your order is only marked paid after Safaricom confirms the payment to our servers." },
  { category: "Payments", sortOrder: 2, question: "Is cash on delivery available?", answer: "Yes — pay on delivery is available in approved counties for orders within the COD limit (currently up to KES 50,000). You can pay cash or M-Pesa to the rider when your order arrives. Pay-on-delivery orders of KES 15,000 or more are confirmed by a quick phone call or WhatsApp message before dispatch." },
  { category: "Payments", sortOrder: 3, question: "What if my M-Pesa payment fails?", answer: "If you cancel the prompt, enter the wrong PIN or the request times out, the order stays unpaid and you can retry from the payment page. If money was deducted but the order shows unpaid, contact support with your M-Pesa receipt code and we will reconcile it." },
  { category: "Lipa Mdogo Mdogo & Pay on Delivery", sortOrder: 1, question: "What is Lipa Mdogo Mdogo and how does it work?", answer: "Lipa Mdogo Mdogo (\"pay small small\") is CHAP's installment plan for eligible electronics — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances. Add an eligible gadget to your cart, choose Lipa Mdogo Mdogo at checkout, pick a 4, 8, 12 or 24 week plan, and pay a 30% deposit today via M-Pesa. The remaining balance attracts 10% interest and is split into weekly M-Pesa installments. We reserve your item and dispatch it as soon as the plan is fully paid — delivered across all 47 counties. Fashion, beauty, groceries and other non-electronic items are not eligible." },
  { category: "Lipa Mdogo Mdogo & Pay on Delivery", sortOrder: 2, question: "Does Lipa Mdogo Mdogo charge interest? Are there any fees?", answer: "Lipa Mdogo Mdogo charges 10% flat interest on the financed balance (the amount left after your deposit), with no hidden fees. Your deposit, interest and total payable are shown clearly at checkout before you confirm the plan. It is available on eligible electronics — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances — for orders from KES 1,500 up to KES 300,000." },
  { category: "Lipa Mdogo Mdogo & Pay on Delivery", sortOrder: 3, question: "How do I pay my weekly Lipa Mdogo Mdogo installments?", answer: "We send an M-Pesa STK Push to your Safaricom number for each installment. You can pay from the secure payment page straight after checkout or anytime from your account order page, and we send email and SMS reminders before each due date. You can also pay an installment early." },
  { category: "Lipa Mdogo Mdogo & Pay on Delivery", sortOrder: 4, question: "What happens if I miss an installment or cancel my plan?", answer: "If a payment is late we'll remind you by SMS and email; unpaid plans may be cancelled and the reserved item released. You can cancel an active plan before dispatch from your account for a refund of everything you've paid. If you completed the plan and the order is cancelled, our finance team processes a refund to your original payment method." },
  { category: "Lipa Mdogo Mdogo & Pay on Delivery", sortOrder: 5, question: "How does pay on delivery work?", answer: "Choose Pay on delivery at checkout if your county is eligible and your order is within the limit (up to KES 50,000). You can pay cash or M-Pesa to the rider when your order arrives — inspect your items before paying. Orders of KES 15,000 or more get a quick phone or WhatsApp confirmation before dispatch." },
  { category: "Returns & Refunds", sortOrder: 1, question: "What is the return policy?", answer: "You can request a return within 7 days of delivery if the item is faulty, damaged on arrival or not as described. Items should be unused and in their original packaging with all accessories. Once we receive and inspect the return, approved refunds are processed to your M-Pesa or bank within 3–5 business days." },
  { category: "Returns & Refunds", sortOrder: 2, question: "How do refunds work?", answer: "Submit a return request from your account under the delivered order. Our team reviews it within 24 hours. Approved refunds are sent back through the original payment method and you can track the status in your account." },
  { category: "Warranty", sortOrder: 1, question: "Do products come with a warranty?", answer: "Yes. Every product's warranty period is clearly shown on its page (for example, 12 or 24 months for electronics). Warranty covers manufacturing defects — physical damage, liquid damage and normal wear are not covered." },
  { category: "Warranty", sortOrder: 2, question: "Are your products genuine?", answer: "We source from authorised distributors and verified suppliers, and every product states its condition (new, refurbished or used) and warranty honestly. If a product is refurbished or used, this is clearly shown before you buy." },
  { category: "Orders & Tracking", sortOrder: 1, question: "How do I track my order?", answer: "Use the Track Order page with your order number (e.g. CHP-…), or sign in and open the order from your account. We also send email, SMS and WhatsApp updates at each stage from payment confirmation to delivery." },
  { category: "Orders & Tracking", sortOrder: 2, question: "Can I cancel or change my order?", answer: "You can cancel an order from your account before it is dispatched. Once an order is shipped you can refuse delivery or request a return after delivery. For changes to the delivery address, contact support as soon as possible." },
  { category: "Resellers & Suppliers", sortOrder: 1, question: "How do I become a CHAP reseller?", answer: "Sign up for a free account, then apply from the Resellers page. Once approved you'll get a unique referral link and code, earn commission on every delivered order placed through your link, and withdraw to M-Pesa once commissions clear." },
  { category: "Resellers & Suppliers", sortOrder: 2, question: "How do I sell my products on CHAP?", answer: "Apply through the Suppliers page with your business details. After verification you can submit products from your supplier portal. CHAP sets the final retail price, handles payment and marketing, and you get paid your wholesale price after delivery and the return window." },
];

export const BLOG_POSTS: {
  slug: string;
  title: string;
  excerpt: string;
  status: "published" | "draft";
  daysAgo: number;
  coverUrl: string;
  featured: boolean;
  seoKeywords: string;
  ctaTitle: string;
  ctaText: string;
  ctaButtonLabel: string;
  ctaUrl: string;
  body: string;
}[] = [
  {
    slug: "best-laptops-under-70000-in-kenya",
    title: "Best Laptops Under KES 70,000 in Kenya (2026 Buyer's Guide)",
    excerpt: "Choosing a laptop under KES 70,000 doesn't mean compromising. Here's what to look for in RAM, storage, processor and battery — plus our top picks and money-saving tips.",
    status: "published",
    daysAgo: 6,
    coverUrl: "/banners/blog-laptops.jpg",
    featured: true,
    seoKeywords: "best laptops under 70000 in Kenya, laptops Kenya 2026, HP Pavilion 15 Kenya, Lenovo IdeaPad Slim 3, buy laptop M-Pesa",
    ctaTitle: "Ready for a faster laptop?",
    ctaText: "Compare genuine laptops with clear specs, warranty and M-Pesa, pay on delivery or Lipa Mdogo Mdogo checkout.",
    ctaButtonLabel: "Shop laptops",
    ctaUrl: "/category/laptops-computers",
    body: `## What matters most at this price?

At the KES 50,000–70,000 mark you can get a genuinely capable laptop for work, campus, freelancing and side hustles. The trick is to spend on the parts that affect your daily experience and avoid paying for features you will never use. Focus on four things:

- **Processor:** Look for an Intel Core i5 (12th Gen or newer) or an AMD Ryzen 5. Avoid older Core i3 chips if you plan to multitask with many browser tabs, Zoom calls and Office documents.
- **Memory:** 8GB is the minimum in 2026. 16GB is worth the upgrade if you keep dozens of tabs open, edit photos or run accounting software alongside your browser.
- **Storage:** Insist on an NVMe SSD — 512GB is the sweet spot. A laptop with a fast SSD will feel quicker than a more expensive model with an older hard drive.
- **Battery and screen:** A 15.6-inch Full HD anti-glare screen is comfortable for study and work. Look for a battery rating of 45Wh or more if you often work away from a socket.

## Our top picks under KES 70,000

### 1. HP Pavilion 15 — Core i5-1235U

The HP Pavilion 15 is our best all-rounder under KES 70,000. The 12th Gen Core i5-1235U handles Office, Zoom, coding and light photo editing with ease. The Full HD display and full-size keyboard make it comfortable for long work sessions, while the aluminium-style finish looks smart in meetings.

### 2. Lenovo IdeaPad Slim 3 — Ryzen 5

If portability matters, the IdeaPad Slim 3 is thinner and lighter, with AMD's efficient Ryzen 5 processor and fast SSD storage. It is an excellent pick for students who carry a laptop to class every day.

### 3. Dell Inspiron 15 — Core i7

If you can stretch slightly above the mid-range, the Dell Inspiron 15 with a 13th Gen Core i7 gives you extra headroom for heavier multitasking, larger spreadsheets and creative work. It is a great long-term buy for freelancers and small business owners.

## How to choose the right laptop for you

Start with the software you use every day. If your work is mostly email, documents and video calls, a Core i5 with 8GB of RAM is plenty. If you edit video, design graphics or run virtual machines, prioritise 16GB of RAM and a faster processor before you worry about screen size.

Think about where you will use the laptop. A 1.4kg ultraportable is easier to carry around town, while a larger 15.6-inch machine gives you a bigger screen and often a numeric keypad for accounting or data entry.

## Mistakes to avoid when buying a laptop in Kenya

- **Buying based on RAM alone:** A laptop with 16GB of RAM and a slow processor can feel sluggish. Balance the processor, storage and memory.
- **Ignoring the display:** A dull, low-resolution screen causes eye strain. Check that the model has a Full HD panel.
- **Forgetting the warranty:** A genuine laptop should come with a clear warranty period and details. On CHAP, every product page shows the warranty period before you pay.
- **Skipping accessories:** A laptop bag, wireless mouse and cooling stand protect your investment and make daily use more comfortable.

## Paying smartly

You can pay instantly with M-Pesa STK Push at checkout, choose pay on delivery in approved counties, or spread the cost with Lipa Mdogo Mdogo on eligible electronics. Lipa Mdogo Mdogo requires a 30% deposit, charges 10% flat interest on the financed balance, and lets you pay the rest weekly over 4, 8, 12 or 24 weeks.

> Ready to shop? Browse our [laptops and computers category](/category/laptops-computers) or check today's [Super Deals](/deals) for limited-time discounts on these exact models.

## Quick buying checklist

1. Confirm the processor generation and RAM.
2. Check that storage is SSD, not a mechanical hard drive.
3. Compare the warranty period and what it covers.
4. Read verified customer reviews.
5. Choose a payment method that fits your budget — M-Pesa, pay on delivery or Lipa Mdogo Mdogo.

With a little comparison, you can get a reliable laptop that serves you for years without overspending.`,
  },
  {
    slug: "how-to-pay-with-mpesa-on-chap",
    title: "How to Pay with M-Pesa on CHAP — Step by Step",
    excerpt: "A quick, safe guide to paying for your order with M-Pesa STK Push, what happens if the prompt times out, and how to spot a payment scam.",
    status: "published",
    daysAgo: 3,
    coverUrl: "/banners/blog-mpesa.jpg",
    featured: false,
    seoKeywords: "pay with M-Pesa on CHAP, M-Pesa STK Push Kenya, online payment Kenya, Lipa Mdogo Mdogo M-Pesa, safe M-Pesa checkout",
    ctaTitle: "Check out in seconds with M-Pesa",
    ctaText: "Add your favourites to the cart and approve a secure M-Pesa STK Push prompt on your phone.",
    ctaButtonLabel: "Shop today's deals",
    ctaUrl: "/deals",
    body: `## Paying with M-Pesa in seconds

M-Pesa is the fastest way to complete an order on CHAP. Instead of typing a paybill number and account number manually, we send a secure STK Push prompt directly to your Safaricom phone. You simply enter your M-Pesa PIN and the payment is confirmed automatically.

## Step by step

1. Add your items to the cart and proceed to checkout.
2. Enter your contact details, delivery county and address.
3. Select **M-Pesa** as your payment method and confirm your Safaricom number.
4. Place the order — Safaricom will send an **STK Push prompt** to your phone.
5. Enter your M-Pesa PIN to approve the payment.

## What happens next?

Safaricom sends a confirmation directly to CHAP's servers. Once the confirmation is verified, your order status changes to **Payment confirmed** and our team begins processing your order. You will receive an order update by email and SMS.

> We never mark an order as paid just because a prompt was sent — only after Safaricom confirms the payment. This protects both you and CHAP.

## If the prompt doesn't arrive

- Wait about 30 seconds and check your phone messages again.
- Make sure your phone has a strong network signal and your M-Pesa balance is sufficient.
- Confirm that the phone number you entered is the one registered for M-Pesa.
- Return to the payment page and tap the button to send a new STK Push.
- If money left your account but the order still shows unpaid, contact support with your M-Pesa receipt code so we can reconcile it quickly.

## Staying safe when paying online

- CHAP will **never** ask you to send money to a personal number or to share your M-Pesa PIN.
- Always check that the amount shown in the M-Pesa prompt matches your order total.
- Never approve a prompt you did not request. If an unexpected prompt appears, cancel it and contact support.
- Use the official CHAP website and verified WhatsApp number shown on our pages.

## Paying for Lipa Mdogo Mdogo plans

If you choose Lipa Mdogo Mdogo for an eligible electronics order, the same M-Pesa STK Push flow is used for your deposit and for each weekly installment. You can pay from the secure payment page after checkout or from your order page in your account. Every successful installment is confirmed automatically and your remaining balance updates immediately.

## Why STK Push is safer than sending money manually

With STK Push, the amount and CHAP's business details are locked to the payment request, so there is no chance of sending money to the wrong number or mistyping an account number. You also get an instant M-Pesa message for your records and a matching receipt in your CHAP order page.

## Other payment options

Prefer to pay when your order arrives? Choose **Pay on delivery** in approved counties and pay cash or M-Pesa to the rider. You can also request bank transfer or invoice details from our support team.

> Ready to try it? Browse [today's deals](/deals) or read our guide to [how Lipa Mdogo Mdogo works](/blog/how-lipa-mdogo-mdogo-installments-work).

## Common questions

**Can I pay for someone else's order?** Yes — enter the recipient's delivery details and your own M-Pesa phone number at checkout.

**What if I enter the wrong phone number?** The prompt will fail or time out. Return to the payment page and send a new request with the correct number.

**How long does confirmation take?** Most payments confirm within seconds, but busy periods can take up to a minute.`,
  },
  {
    slug: "smartphone-buying-guide-kenya-under-30000",
    title: "Smartphone Buying Guide: Best Phones Under KES 30,000 in Kenya",
    excerpt: "Big battery, 5G or a great camera? What to prioritise when buying a phone under KES 30,000 — and which models deliver the best value.",
    status: "published",
    daysAgo: 12,
    coverUrl: "/banners/blog-phones.jpg",
    featured: false,
    seoKeywords: "best phones under 30000 in Kenya, smartphone buying guide Kenya, Infinix Hot 50 Pro, Redmi Note 14 Kenya, Tecno Camon 30",
    ctaTitle: "Find your next smartphone",
    ctaText: "Compare AMOLED displays, big batteries, 256GB storage and genuine warranty on our phones and tablets page.",
    ctaButtonLabel: "Shop phones",
    ctaUrl: "/category/phones-tablets",
    body: `## What can you expect under KES 30,000?

The sub-KES 30,000 segment is the most competitive in Kenya. You can now get AMOLED screens, 120Hz refresh rates, 256GB storage and 50MP cameras — if you choose carefully. The key is knowing which specifications matter for the way you actually use your phone every day.

## Our priorities when comparing phones

- **Battery:** Look for 5,000mAh or more, with at least 18W charging. If you use your phone for work calls, mobile money and social media all day, battery life matters more than a slight camera upgrade.
- **Display:** AMOLED is brighter and more power-efficient than LCD, especially outdoors. A 120Hz refresh rate makes scrolling feel smoother.
- **Storage:** 256GB is now common at this price. Take it over 128GB if the price difference is small — photos, videos and apps fill up storage quickly.
- **Software updates:** Two or more years of security updates help keep your phone safe and your banking apps working.
- **Camera:** A 50MP main camera with good software processing usually beats a phone that only advertises a high megapixel count. Look for samples and reviews rather than megapixel numbers alone.

## Top picks at CHAP

- **Infinix Hot 50 Pro 4G** — a slim design, 120Hz AMOLED display and 256GB storage. Great value for entertainment and everyday apps.
- **Xiaomi Redmi Note 14** — a 108MP camera and smooth 120Hz AMOLED screen for people who love taking photos.
- **Tecno Camon 30** — a 50MP Sony camera and 70W fast charging that tops up quickly during a short break.
- **Samsung Galaxy A55 5G** — if you can stretch the budget, Samsung's build quality, long software support and reliable cameras make it a strong long-term choice.

## Should you buy 4G or 5G?

5G is rolling out in more parts of Kenya, particularly in Nairobi, Mombasa, Kisumu and other major towns. If you plan to keep your phone for three years or more and live in an area with 5G coverage, a 5G phone is a good investment. Otherwise, a well-priced 4G phone with a big battery and strong display will serve you well and save money.

## Don't forget the essentials

Once you choose your phone, protect it with a quality case and a tempered glass screen protector. A power bank is also a smart addition if you travel or work away from a power socket. You can add these to your order from our [phone accessories category](/category/phone-accessories).

## How to pay smartly for your new phone

Pay instantly with M-Pesa STK Push or choose pay on delivery in approved counties. If you are buying an eligible phone, you can also use Lipa Mdogo Mdogo: pay a 30% deposit today, then spread the balance over weekly M-Pesa installments for 4, 8, 12 or 24 weeks. Interest is 10% on the financed balance and is shown clearly before you confirm the plan.

## Before you check out

1. Read verified reviews from other customers.
2. Compare the price and warranty on each product page.
3. Check that the exact storage and colour you want is in stock.
4. Choose the delivery method that suits your county.

Browse all [phones and tablets](/category/phones-tablets) or see this week's [Super Deals](/deals) for the best prices.`,
  },
  {
    slug: "how-reseller-programme-works",
    title: "Sell with CHAP: How the Reseller Programme Works",
    excerpt: "Turn your WhatsApp status, TikTok and Facebook groups into income. Here is exactly how CHAP reseller commissions, tracking and M-Pesa withdrawals work.",
    status: "published",
    daysAgo: 20,
    coverUrl: "/banners/blog-reseller.jpg",
    featured: false,
    seoKeywords: "CHAP reseller programme, earn money online Kenya, affiliate Kenya, M-Pesa commissions, resell electronics Kenya",
    ctaTitle: "Turn your social feed into income",
    ctaText: "Join free, share unique product links on WhatsApp or TikTok, and withdraw your commission to M-Pesa.",
    ctaButtonLabel: "Become a reseller",
    ctaUrl: "/resellers",
    body: `## Sell with CHAP. We handle the rest.

CHAP's reseller programme lets everyday Kenyans earn commission by sharing products they love — without buying stock, handling deliveries or chasing payments. If you have an active social media presence, a WhatsApp status or a community group, you can turn your recommendations into extra income.

## How it works

1. **Register free** from the [Resellers page](/resellers) and wait for approval.
2. **Share your unique links** for any product on CHAP. Every link carries your reseller code.
3. When someone buys through your link, we track the sale for 30 days using last-click attribution.
4. Once the order is **delivered** and the return window closes, your commission becomes withdrawable.
5. **Withdraw to M-Pesa** once you reach the minimum withdrawal amount.

## How much can you earn?

Commission is a percentage of the item price — typically 4–6%, with higher rates on selected products and fashion. The exact commission amount is shown on every product inside your reseller catalogue, so you always know what a sale will earn before you share it.

> Resellers never collect customer payments. Customers always check out and pay on CHAP, so you never handle cash, cards or disputes.

## Tips to earn more

- Share your link on WhatsApp status and in genuinely helpful product groups.
- Post deal finds on TikTok and explain why a product is worth buying.
- Focus on products with good ratings and healthy stock so customers can complete their orders.
- Share your overall reseller page link alongside individual products so followers can browse everything.
- Follow up politely with people who ask questions — good service leads to more clicks and sales.
- Keep your product knowledge sharp: mention battery life, warranty and who the product is best for before sharing your link.

## Getting paid safely

Your reseller dashboard shows clicks, orders, approved commissions and pending balances. When an order is delivered and the return window has passed, the commission moves to your cleared balance. You can then request a withdrawal to your M-Pesa number from the payouts page.

Keep your account details accurate, especially your M-Pesa phone number, and never share your password with anyone. CHAP will never ask for your M-Pesa PIN or an OTP code.

## Do I need to buy stock?

No. Reselling on CHAP is commission-based. You promote genuine products listed on CHAP, and we handle the sale, payment, delivery and customer support. That means you can start earning with only a phone and an internet connection.

## Ready to start?

Pick one product you genuinely recommend, share your personal experience with it, and answer questions quickly. Consistency beats spam: a few helpful posts each week build trust, and trust turns followers into customers.

## Frequently asked questions

**Is it free to join?** Yes. Creating an account and applying to the reseller programme is free.

**How long does approval take?** Our team reviews applications and you will receive an email once your account is approved.

**Can I share products from any category?** Yes — you can share any active product. Your dashboard highlights the commission you earn on each item.

**What happens if an order is returned?** Commission is only confirmed after delivery and the return window, so returned or cancelled orders do not earn commission.

[Join the reseller programme](/resellers) today and start sharing smarter.`,
  },
  {
    slug: "draft-home-office-setup-guide",
    title: "Build a Productive Home Office Under KES 100,000 in Kenya",
    excerpt: "A practical guide to setting up a comfortable, reliable home office on a budget — desk, chair, laptop, monitor, printer and power backup.",
    status: "published",
    daysAgo: 8,
    coverUrl: "/banners/blog-home-office.jpg",
    featured: false,
    seoKeywords: "home office setup Kenya, work from home budget Kenya, buy laptop Kenya, ergonomic chair Kenya, home office under 100000",
    ctaTitle: "Build your productive home office",
    ctaText: "Shop laptops, monitors, printers and office essentials with delivery across all 47 counties.",
    ctaButtonLabel: "Shop office & tech",
    ctaUrl: "/category/laptops-computers",
    body: `## Why a proper home office pays for itself

Whether you work remotely, run a small business or study online, a well-planned home office makes you more productive and protects your health. You do not need to spend a fortune. With a clear budget of around KES 100,000, you can assemble a setup that is comfortable for long hours and reliable enough for client calls, spreadsheets and creative work.

## Start with the essentials

### 1. A reliable laptop

Your laptop is the heart of the setup. Look for a modern Intel Core i5 or Ryzen 5 processor, 8GB–16GB of RAM and a fast SSD. A 15.6-inch Full HD screen is a good balance between portability and comfortable viewing. If you already own a capable laptop, spend the saved budget on a better chair and monitor instead.

### 2. A comfortable chair and desk

A supportive chair with adjustable height and good back support matters more than a fancy desk. Choose a desk that gives you enough space for your laptop, a notebook and a drink, with room to keep cables tidy. Our [office and productivity category](/category/office-productivity) has practical options for home offices.

### 3. A monitor and keyboard

Working on a laptop screen all day can strain your neck and eyes. Adding a 24-inch Full HD monitor lets you keep documents side by side. A wireless keyboard and mouse combo keeps your desk uncluttered and lets you place the laptop at a comfortable height.

### 4. A printer or scanner

If your work involves invoices, contracts, school forms or shipping labels, an all-in-one printer is worth including. A compact inkjet or laser printer can print, scan and copy without taking up much desk space. Check the cost of replacement cartridges before you choose a model.

## Don't forget power and internet

Power interruptions can ruin a client call or lose unsaved work. A small UPS or a reliable power bank for your laptop keeps you running during short outages. For internet, compare fibre and mobile data bundles based on your area and usage. A backup mobile router or hotspot is useful if your main connection goes down.

## Budget breakdown

- Laptop: around KES 50,000–60,000
- Ergonomic chair: KES 10,000–15,000
- Desk: KES 8,000–12,000
- 24-inch monitor: KES 12,000–16,000
- Keyboard and mouse: KES 2,000–4,000
- Power protection and cables: KES 3,000–5,000

You can phase the purchases over a few months: start with the laptop and chair, then add the monitor and accessories as your budget allows.

## Paying for your setup

CHAP accepts M-Pesa STK Push for instant payment and pay on delivery in approved counties. For eligible electronics such as laptops, monitors, printers and home appliances, you can use Lipa Mdogo Mdogo: pay a 30% deposit today, then spread the balance over weekly M-Pesa installments for 4, 8, 12 or 24 weeks. The plan charges 10% flat interest on the financed balance and shows your full schedule before you confirm.

## Final checklist

1. Measure your available space before buying a desk.
2. Set the monitor at eye level.
3. Keep cables organised and off the floor.
4. Test your internet and power backup before an important call.
5. Add a small plant or lamp to make the space pleasant.

Browse the [office and productivity range](/category/office-productivity) and [laptops and computers](/category/laptops-computers) to start building your home office today.`,
  },
  {
    slug: "best-tvs-under-40000-in-kenya",
    title: "Best TVs Under KES 40,000 in Kenya: Smart TV Buying Guide",
    excerpt: "Smart features, 4K resolution or a bigger screen? Here's how to choose the best television under KES 40,000 in Kenya — plus our top picks and setup tips.",
    status: "published",
    daysAgo: 15,
    coverUrl: "/banners/deals-header.jpg",
    featured: false,
    seoKeywords: "best TVs under 40000 in Kenya, smart TV buying guide Kenya, Hisense 43 inch Kenya, LG 4K TV Kenya, buy TV M-Pesa",
    ctaTitle: "Upgrade your movie nights",
    ctaText: "Compare 32-inch and 43-inch smart TVs with 4K, streaming apps and genuine warranty.",
    ctaButtonLabel: "Shop TVs",
    ctaUrl: "/category/tvs",
    body: `## What can you get under KES 40,000?

Television prices in Kenya have become much more competitive. Under KES 40,000 you can find 32-inch to 43-inch smart TVs with Full HD or 4K resolution, built-in Wi-Fi, streaming apps and multiple HDMI ports. The right choice depends on how far you sit from the screen, what you watch and whether you plan to connect a soundbar or gaming console.

## Key features to compare

### Screen size and viewing distance

A 43-inch TV is the sweet spot for most Kenyan living rooms. If you sit about two metres away, 43 inches gives an immersive picture without overwhelming the room. For a small bedroom, a 32-inch TV is comfortable and easier on the budget.

### Resolution: HD, Full HD or 4K

4K TVs are now available at attractive prices, especially in the 43-inch range. If you watch Netflix, YouTube or DStv and sit close enough to notice detail, 4K is worth considering. A good Full HD panel will still look sharp for regular digital TV broadcasts.

### Smart TV platform

A smart TV should make it easy to open YouTube, Netflix and other streaming apps without an extra box. Check that the interface feels responsive and that the remote is simple to use. Built-in Wi-Fi saves you from extra cables.

### Ports and sound

Look for at least two HDMI ports if you plan to connect a decoder, soundbar or console. Most slim TVs have modest built-in speakers, so a budget soundbar or home theatre system can make a big difference to movie nights.

## Our top picks

- **Hisense 43A6K 4K Smart TV** — a strong all-round 43-inch 4K smart TV with popular streaming apps and a slim bezel.
- **LG 43-inch 4K Smart TV** — excellent picture processing and a user-friendly webOS interface.
- **Samsung 32-inch Smart TV** — a practical bedroom or small living room option with a crisp display and easy screen mirroring.

Be sure to check the exact model, warranty and stock on each product page before ordering.

## Smart TV apps worth checking

Before buying, confirm the TV supports the streaming apps you use most, such as YouTube, Netflix and local catch-up services. A responsive smart interface and regular software updates make a big difference to daily viewing, especially if you do not plan to add a separate TV box.

## Tips for installing your new TV

1. Mount the TV at eye level when seated, or use a sturdy TV stand.
2. Connect your Wi-Fi and update the TV software before watching.
3. Adjust picture mode to "Standard" or "Movie" instead of the bright showroom "Vivid" mode.
4. Use a surge protector to protect the TV from power spikes.
5. Keep the screen clean with a soft dry cloth — never spray liquid directly on it.

## How to pay

Pay instantly with M-Pesa STK Push or choose pay on delivery in approved zones. Eligible TVs qualify for Lipa Mdogo Mdogo: pay a 30% deposit today, then weekly M-Pesa installments over 4, 8, 12 or 24 weeks. A 10% flat interest applies to the financed balance and is shown clearly before you confirm your plan.

## Before you buy

- Measure the space where the TV will sit.
- Confirm the warranty period and what it covers.
- Read customer reviews about picture quality and sound.
- Check that the model includes the streaming apps you use.

Shop our [TVs and electronics category](/category/tvs) or check the latest [Super Deals](/deals) for limited-time TV discounts.`,
  },
  {
    slug: "best-fridges-in-kenya-buying-guide",
    title: "How to Choose the Best Fridge in Kenya: Size, Energy & Budget Guide",
    excerpt: "Single door or double door? How many litres does your family need? A practical guide to buying a fridge or freezer in Kenya without overspending on energy.",
    status: "published",
    daysAgo: 18,
    coverUrl: "/banners/hero-super-deals.jpg",
    featured: false,
    seoKeywords: "best fridge in Kenya, fridge buying guide Kenya, double door fridge Kenya, energy saving fridge, Lipa Mdogo Mdogo appliances",
    ctaTitle: "Upgrade your kitchen",
    ctaText: "Find single-door, double-door and frost-free fridges with clear warranties and financing options.",
    ctaButtonLabel: "Shop home appliances",
    ctaUrl: "/category/home-appliances",
    body: `## Why choosing the right fridge matters

A fridge runs every hour of every day, so the wrong choice can cost you money for years. Buying a model that is too small leads to daily frustration, while an oversized or inefficient fridge wastes electricity and space. In Kenya's climate and power environment, reliability, energy use and after-sales support are just as important as price.

## Step 1: Decide on the size and layout

For a single person or couple, a 90–150 litre single-door fridge is often enough. For a family of three to five, a 150–250 litre double-door fridge gives you separate fridge and freezer compartments and better organisation. Larger families or small businesses can consider 300 litres and above.

Think about your kitchen space before buying. Measure the width, depth and height of the available spot, and leave breathing room around the fridge for ventilation. Check that the door can open fully without hitting a wall or cabinet.

## Step 2: Compare energy consumption

Energy use is one of the biggest running costs. Look for energy-efficient models and compare the rated power consumption where available. A well-insulated fridge maintains temperature with less work from the compressor, which is especially helpful during power fluctuations.

## Step 3: Consider defrost and cooling features

Manual-defrost models are affordable and reliable, but you will need to defrost the freezer occasionally. Frost-free or no-frost models prevent ice build-up and are more convenient for busy families. Some models include a dedicated chiller compartment for meat and fish, adjustable shelves and crisper drawers for vegetables.

## Step 4: Don't overlook after-sales support

Check the warranty period and whether spare parts are easy to find in Kenya. Popular brands such as LG, Samsung, Hisense and Ramtons have service networks in major towns. Read customer reviews and buy from a trusted retailer.

## Practical tips for using your fridge efficiently

- Place the fridge away from direct sunlight and the cooker.
- Leave a gap behind and around the fridge for air circulation.
- Do not overload the fridge — cold air needs space to circulate.
- Keep the door seals clean and check that they close tightly.
- Defrost manual freezers before ice builds up.
- Let hot food cool slightly before putting it inside.

## Can you put a fridge on Lipa Mdogo Mdogo?

Yes — home appliances are among the eligible electronics for Lipa Mdogo Mdogo. You pay a 30% deposit today via M-Pesa and spread the balance over weekly installments for 4, 8, 12 or 24 weeks. The plan charges 10% flat interest on the financed balance, with the full cost and schedule shown at checkout before you confirm. That makes it easier to buy a quality fridge without draining your emergency savings.

## Budget guide

- Small single-door fridge: entry-level budget
- Double-door family fridge: mid-range budget
- Large frost-free fridge or side-by-side: premium budget

Set a realistic budget that includes delivery and any stand or stabiliser you might need. A voltage stabiliser or surge protector can help protect the compressor during power fluctuations.

## Final checklist

1. Measure your space and doorways.
2. Match the capacity to your household size.
3. Compare energy use and warranty.
4. Read verified reviews.
5. Choose M-Pesa, pay on delivery or Lipa Mdogo Mdogo.

Browse [home appliances](/category/home-appliances) and [fridges and freezers](/category/fridges) to compare models and prices.`,
  },
  {
    slug: "how-lipa-mdogo-mdogo-installments-work",
    title: "How Lipa Mdogo Mdogo Works at CHAP: Deposit, Interest & Weekly Payments",
    excerpt: "Everything you need to know about Lipa Mdogo Mdogo — which electronics qualify, how the 30% deposit and 10% interest work, and how weekly M-Pesa installments are collected.",
    status: "published",
    daysAgo: 5,
    coverUrl: "/banners/hero-payday.jpg",
    featured: false,
    seoKeywords: "Lipa Mdogo Mdogo CHAP, Lipa Mdogo Mdogo interest, electronics installments Kenya, weekly M-Pesa payments, buy phone on installments Kenya",
    ctaTitle: "Own it today with Lipa Mdogo Mdogo",
    ctaText: "Pay a 30% deposit, then spread the balance weekly over 4, 8, 12 or 24 weeks on eligible electronics.",
    ctaButtonLabel: "Shop eligible electronics",
    ctaUrl: "/category/phones-tablets",
    body: `## What is Lipa Mdogo Mdogo?

Lipa Mdogo Mdogo means "pay small small". It is CHAP's in-house installment plan that lets you take home an eligible electronic product today by paying a deposit, then spreading the remaining balance over weekly M-Pesa installments. It is designed for people who want a phone, laptop, TV or home appliance now without using a loan app or credit card.

## Which products are eligible?

Lipa Mdogo Mdogo is available on eligible electronics only:

- Phones and tablets
- Laptops and computers
- TVs, audio and headphones
- Home appliances such as fridges, washing machines and small appliances
- Smart home and security devices
- Gaming consoles and accessories

Fashion, beauty, groceries, cookware, office furniture and other non-electronic items are not eligible. If your cart contains a non-eligible item, the checkout will explain that the plan is only available for eligible electronics.

## How the deposit and interest work

The standard plan requires a **30% deposit** of your order total, paid today via M-Pesa STK Push. The remaining balance — called the financed balance — attracts a **10% flat interest** charge. Your deposit, interest amount and total payable are shown clearly at checkout before you confirm the plan.

Here is a simple example:

- Order total: KES 28,999
- 30% deposit today: KES 8,700
- Financed balance: KES 20,299
- 10% interest on the financed balance: about KES 2,030
- Balance paid weekly over 8 weeks: about KES 2,792 per week
- Total payable: KES 31,029

The exact figures are calculated automatically at checkout and depend on the plan length you choose.

## Choose your term

You can choose 4, 8, 12 or 24 weekly installments. Shorter terms mean larger weekly payments; longer terms reduce the weekly amount. Pick a plan that fits your weekly budget comfortably.

## How weekly payments are collected

After you place the order, you are taken to a secure payment page. We send an M-Pesa STK Push prompt to your Safaricom number for the deposit and for each weekly installment. You can also pay from your account order page or the tracking page. We send email reminders before due dates.

Once each payment is confirmed by Safaricom, your schedule updates automatically. Your items are reserved from the moment the plan starts and are packed and dispatched as soon as the final installment clears.

## What happens if you miss a payment?

If a payment is late, we send reminders by SMS and email. Unpaid plans may be cancelled and the reserved item released. You can pay an installment early at any time. If you cancel an active plan before dispatch, you are refunded what you have paid, less any delivery costs already incurred.

## Lipa Mdogo Mdogo vs other payment options

Pay with M-Pesa if you want to settle the full amount instantly. Choose pay on delivery in approved counties if you prefer to inspect the item before paying. Lipa Mdogo Mdogo is best when you need the item now and want to spread the cost over several weeks with clear, predictable payments.

## Ready to start?

Look for the Lipa Mdogo Mdogo panel on eligible product pages and choose the plan at checkout. Browse [phones and tablets](/category/phones-tablets), [laptops and computers](/category/laptops-computers) or [home appliances](/category/home-appliances) to find your next upgrade.`,
  },
  {
    slug: "best-wireless-headphones-under-10000-kenya",
    title: "Best Wireless Headphones Under KES 10,000 in Kenya (2026 Guide)",
    excerpt: "Looking for wireless headphones under KES 10,000? Compare battery life, noise cancellation, comfort and call quality to find the best fit for work, travel and workouts.",
    status: "published",
    daysAgo: 10,
    coverUrl: "/banners/hero-new-arrivals.jpg",
    featured: false,
    seoKeywords: "best wireless headphones under 10000 in Kenya, Sony WH-CH720N Kenya, Anker Soundcore Life Q30, Oraimo FreePods 4, budget headphones Kenya",
    ctaTitle: "Find your perfect sound",
    ctaText: "Shop wireless headphones, earbuds and speakers with noise cancellation, long battery life and fast delivery.",
    ctaButtonLabel: "Shop audio",
    ctaUrl: "/category/audio",
    body: `## Wireless headphones under KES 10,000

Wireless headphones have become an everyday essential — for music, podcasts, online meetings, gaming and blocking out noise on the matatu. The good news is that you no longer need to spend a fortune to get decent sound, long battery life and a comfortable fit.

## What to look for

### Battery life

Look for at least 20–30 hours of playback on a single charge, and a quick-charge feature that gives you several hours of listening from a short charge. If you commute daily, a USB-C charging port is also convenient.

### Comfort and fit

Over-ear headphones with soft ear cushions are ideal for long listening sessions at home or in the office. In-ear buds are lighter and easier to carry, especially for workouts. If you wear glasses, choose a model with gentle clamping force.

### Noise cancellation and call quality

Active noise cancellation helps reduce engine and traffic noise, while passive isolation comes from a good seal. If you take many calls, look for a model with a built-in microphone that clearly picks up your voice. Read reviews about call quality rather than relying only on the box description.

### Connectivity and controls

Bluetooth 5.2 or newer gives a more stable connection and better battery efficiency. Easy-to-reach buttons or touch controls for play/pause, volume and calls make daily use much smoother. Multipoint pairing is a bonus if you switch between a laptop and phone.

## Wired or wireless?

Wireless headphones are ideal for commuting, workouts and working from a laptop without cables. If you mostly listen at a desk and want the lowest possible price, wired headphones can offer great sound for less, but wireless models with Bluetooth 5.3 and USB-C charging are easier to live with every day.

## Our top picks

- **Sony WH-CH720N** — lightweight over-ear headphones with active noise cancellation, long battery life and clear call quality. Great for work and travel.
- **Oraimo FreePods 4 ANC** — budget-friendly earbuds with active noise cancellation and a compact charging case.
- **Anker Soundcore Life Q30** — comfortable over-ear headphones with strong noise cancellation and rich bass.
- **JBL Go 4** — if you prefer a portable speaker for shared listening, this compact Bluetooth speaker delivers surprising punch for its size.

Choose over-ear headphones for all-day comfort and focus; choose earbuds for portability and exercise.

## How to get the best sound

1. Choose the right ear tips for a secure seal.
2. Use the equaliser in your music app to tune bass and treble.
3. Keep firmware updated through the companion app where available.
4. Avoid listening at very high volumes for long periods.
5. Store headphones in a pouch to protect the ear cushions and hinges.

## Paying for your headphones

CHAP accepts M-Pesa STK Push for fast checkout and offers pay on delivery in approved counties. Headphones and audio accessories are electronics, so they may also qualify for Lipa Mdogo Mdogo: pay a 30% deposit today and spread the rest over weekly M-Pesa installments for 4, 8, 12 or 24 weeks. Interest is 10% on the financed balance and the full schedule is shown at checkout.

## Before you buy

- Compare battery life and charging time.
- Check the warranty period.
- Read verified reviews about comfort and microphone quality.
- Confirm stock and delivery time for your county.

Browse [audio and headphones](/category/audio) or check today's [Super Deals](/deals) for discounts on wireless audio.`,
  },
  {
    slug: "how-to-track-your-chap-order-and-delivery",
    title: "How to Track Your CHAP Order & Understand Delivery Timelines",
    excerpt: "Placed an order and wondering where it is? Here's how to track your CHAP order, what each status means, and how delivery times work across Kenya's 47 counties.",
    status: "published",
    daysAgo: 2,
    coverUrl: "/banners/page-blog.jpg",
    featured: false,
    seoKeywords: "track CHAP order, CHAP delivery Kenya, order tracking Kenya, delivery timelines Kenya, CHAP customer support",
    ctaTitle: "Track every order with confidence",
    ctaText: "Browse genuine products delivered to all 47 counties, with live order status from checkout to doorstep.",
    ctaButtonLabel: "Browse all products",
    ctaUrl: "/products",
    body: `## Tracking your order is easy

After you place an order on CHAP, you can follow it from payment confirmation all the way to delivery. Every order has a unique order number that looks like CHP-XXXXXX-XXXXXX. Keep this number safe — you will need it to track your order or contact support.

## How to track your order

1. Go to the [Track Order page](/track).
2. Enter your order number.
3. Enter the email address or phone number you used at checkout.
4. Tap **Track** to see your order status, items, payment progress and delivery updates.

If you have an account, you can also sign in and open **Account → Orders** to see all your orders and their current status. You can also view and download your invoice or receipt from the order page.

## What each order status means

- **Order received** — we have your order and are waiting for payment confirmation or a quick confirmation call for high-value pay-on-delivery orders.
- **Payment confirmed** — your payment has been verified and your order is ready for processing.
- **Processing** — our team is preparing your items for packing.
- **Supplier notified** — an item fulfilled by a marketplace supplier has been sent to the supplier for dispatch.
- **Ready for dispatch** — your parcel is packed and waiting for the courier.
- **Shipped** — your parcel has left our warehouse or the supplier and is on the way.
- **Out for delivery** — the rider or courier is delivering your parcel today.
- **Delivered** — your order has arrived. Please inspect your items on delivery.

If you chose Lipa Mdogo Mdogo, your order stays reserved while you pay your weekly installments and moves to processing once the final payment clears.

If an order includes several items, some products may be packed in separate parcels. Each parcel appears with its own tracking update so you can see exactly what has been dispatched and what is still being prepared.

## Delivery timelines across Kenya

Delivery times depend on your county, the delivery method and stock availability:

- **Nairobi metro:** often same-day or next-day delivery for orders placed early.
- **Major towns** such as Mombasa, Kisumu, Nakuru and Eldoret: typically 1–2 business days.
- **Other counties:** usually 2–4 business days via courier or pickup point.

Marketplace items fulfilled by verified suppliers may arrive separately and can take a little longer. You will receive updates by email and SMS at each stage.

## Delivery methods

- **Doorstep delivery:** delivered to your address by rider or courier.
- **Courier delivery:** delivered to your town or nearest courier office.
- **Pickup point:** collect from a partner pickup location near you.

Delivery fees are calculated at checkout based on your county, the weight of your items and the delivery method you choose.

## What if my order is delayed?

Check the tracking page first for the latest status. If an order is marked as shipped, the courier may need a little extra time during busy periods. You can contact our support team on WhatsApp with your order number for a quick update. We are available seven days a week.

## Get help quickly

- Have your order number ready.
- For payment issues, include the M-Pesa receipt code if you have it.
- For delivery changes, contact us as early as possible.
- For returns, start the request from your account order page within the return window.

Ready to shop? Browse [Super Deals](/deals) or [all products](/products) and track your next order with confidence.`,
  },
];
