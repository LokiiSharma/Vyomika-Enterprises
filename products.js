/* ==========================================================================
   Vyomika Enterprises — Store Config & Product Catalog
   Edit STORE_CONFIG and PRODUCTS below to update your store details.
   ========================================================================== */

window.STORE_CONFIG = {
  brandName: "Vyomika Enterprises",
  tagline: "Curated Quality Essentials & Everyday Commerce",
  domain: "www.vyomikaenterprises.in",
  email: "support@vyomikaenterprises.in",
  phone: "+91 98765 43210",
  whatsappNumber: "919876543210",
  city: "New Delhi, India",
  freeShippingThreshold: 999,
  standardShippingFee: 79,
  gstRatePercent: 18,
  promoCodes: {
    WELCOME10: { discountPercent: 10, label: "10% off welcome offer" },
    VYOMIKA15: { discountPercent: 15, minSubtotal: 1999, label: "15% off orders above ₹1,999" }
  }
};

window.PRODUCTS = [
  {
    id: "ve-01",
    name: "AeroPulse ANC Wireless Headphones",
    category: "Electronics",
    price: 2499,
    originalPrice: 3999,
    rating: 4.8,
    reviews: 142,
    badge: "Bestseller",
    accent: "#1f3a3d",
    icon: "headphones",
    variants: ["Matte Obsidian", "Warm Sand", "Slate Blue"],
    shortDesc: "40-hour battery, active noise cancellation & USB-C fast charging.",
    description:
      "Engineered for clear calls and immersive audio throughout your workday or commute. Features dual-mic ENC, plush memory-foam earcups, Bluetooth 5.3 multipoint pairing, and a foldable travel design.",
    specs: ["40h Playback", "Bluetooth 5.3", "Active Noise Cancelling", "1-Year Warranty"]
  },
  {
    id: "ve-02",
    name: "Kanso Ceramic Pour-Over Kettle",
    category: "Home & Living",
    price: 1649,
    originalPrice: 2299,
    rating: 4.9,
    reviews: 88,
    badge: "New Arrival",
    accent: "#c2592c",
    icon: "kettle",
    variants: ["Terracotta Matte", "Ivory Stone", "Charcoal"],
    shortDesc: "Precision gooseneck spout with insulated walnut-finish handle.",
    description:
      "Crafted from food-grade 304 stainless steel with a heat-resistant matte finish and balanced gooseneck spout for steady pouring. Suitable for induction, gas, and electric cooktops.",
    specs: ["900 ml Capacity", "304 Stainless Steel", "Induction Ready", "Ergonomic Grip"]
  },
  {
    id: "ve-03",
    name: "Vastra Handloom Linen Work Tote",
    category: "Fashion",
    price: 1299,
    originalPrice: 1799,
    rating: 4.7,
    reviews: 64,
    badge: "Popular",
    accent: "#6b4f3b",
    icon: "tote",
    variants: ["Natural Oatmeal", "Olive Moss", "Indigo Charcoal"],
    shortDesc: "Fits 15.6\" laptops with padded sleeve and water-resistant lining.",
    description:
      "Woven from heavy-gauge organic cotton-linen canvas with reinforced vegan-leather straps, brass hardware, an internal bottle pocket, and a cushioned laptop compartment.",
    specs: ["Fits 15.6\" Laptop", "Heavyweight Canvas", "Zippered Closure", "Water-Resistant"]
  },
  {
    id: "ve-04",
    name: "Lumen Desk Lamp & Qi Wireless Dock",
    category: "Office & Essentials",
    price: 1899,
    originalPrice: 2799,
    rating: 4.8,
    reviews: 119,
    badge: "Top Rated",
    accent: "#2d4a53",
    icon: "lamp",
    variants: ["Anodized Black", "Brushed Silver"],
    shortDesc: "3-tone eye-care LED lighting with built-in 15W fast wireless pad.",
    description:
      "Declutter your workspace with flicker-free adjustable warm-to-daylight illumination, stepless touch dimming, and an integrated Qi fast-charging base for phones and earbuds.",
    specs: ["15W Qi Fast Charge", "3 Color Temps", "Flicker-Free CRI 95+", "Aluminum Body"]
  },
  {
    id: "ve-05",
    name: "Terra Copper-Core Insulated Bottle",
    category: "Home & Living",
    price: 799,
    originalPrice: 1199,
    rating: 4.6,
    reviews: 205,
    badge: "Value Pick",
    accent: "#9c4a2d",
    icon: "bottle",
    variants: ["Forest Pine (750ml)", "Terracotta (750ml)", "Midnight (1L)"],
    shortDesc: "24h cold / 12h hot double-wall vacuum flask with leakproof cap.",
    description:
      "Built for daily hydration at the office, gym, or on the road. Sweat-proof powder coating ensures a steady grip while the wide mouth easily fits ice cubes.",
    specs: ["750 ml / 1 L", "24h Cold / 12h Hot", "BPA-Free", "Leakproof Seal"]
  },
  {
    id: "ve-06",
    name: "ArcDesk Aluminum Laptop Riser",
    category: "Office & Essentials",
    price: 1099,
    originalPrice: 1599,
    rating: 4.7,
    reviews: 93,
    badge: "",
    accent: "#374151",
    icon: "stand",
    variants: ["Space Grey", "Silver"],
    shortDesc: "6-level ergonomic elevation, foldable alloy frame & velvet pouch.",
    description:
      "Reduces neck and wrist strain during long working hours while improving airflow under your laptop. Supports laptops and tablets from 10 to 17 inches up to 10 kg.",
    specs: ["6 Height Angles", "CNC Aluminum", "Anti-Slip Silicone", "Foldable Design"]
  },
  {
    id: "ve-07",
    name: "VoltEdge 20000mAh 65W Power Bank",
    category: "Electronics",
    price: 2799,
    originalPrice: 3699,
    rating: 4.9,
    reviews: 77,
    badge: "Pro Pick",
    accent: "#1e3a5f",
    icon: "powerbank",
    variants: ["Graphite Black", "Arctic White"],
    shortDesc: "Charges laptops, tablets & phones rapidly via dual USB-C PD ports.",
    description:
      "High-density lithium-polymer cells deliver up to 65W USB-C Power Delivery—capable of charging ultrabooks, smartphones, and cameras simultaneously with smart thermal protection.",
    specs: ["20,000 mAh", "65W USB-C PD", "Digital LED Display", "Airline Safe"]
  },
  {
    id: "ve-08",
    name: "Sora Minimalist Analog Wristwatch",
    category: "Fashion",
    price: 2199,
    originalPrice: 3299,
    rating: 4.8,
    reviews: 51,
    badge: "Limited",
    accent: "#3d2c2e",
    icon: "watch",
    variants: ["Cognac Strap / Ivory Dial", "Black Strap / Slate Dial"],
    shortDesc: "Japanese quartz movement, sapphire-coated glass & quick-release strap.",
    description:
      "Clean, versatile dress-casual timepiece housed in a slim 7mm brushed steel case with 3 ATM splash resistance and interchangeable genuine leather straps.",
    specs: ["Japanese Quartz", "40mm Slim Case", "3 ATM Water Resist", "2-Year Warranty"]
  }
];
