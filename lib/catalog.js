// The product catalog. Prices are whole Sri Lankan rupees (LKR). The server
// always prices an order from this list, never from what the browser sends.
//
// Each product has `options`: one or more lists the shopper picks from (a size,
// or a shirt size and a waist size for a set). The chosen values, joined with
// " / ", are the line's `size`, and the line's SKU is the product SKU plus the
// values, e.g. SV-LS01-M or SV-SET01-M-32.

export const CURRENCY = "LKR";

const TOPS = ["S", "M", "L", "XL", "XXL"];
const WAIST = ["30", "32", "34", "36", "38"];

export const SIZE_GUIDES = {
  tops: {
    title: "Shirts, polos and tees",
    head: ["Size", "Chest (in)", "Length (in)", "Fits chest"],
    rows: [["S", "40", "28", "36–38"], ["M", "42", "29", "38–40"], ["L", "44", "30", "40–42"], ["XL", "46", "31", "42–44"], ["XXL", "48", "32", "44–46"]],
    note: "Garment measurements, laid flat and doubled. Between sizes? Take the larger one for a relaxed fit.",
  },
  waist: {
    title: "Trousers",
    head: ["Waist", "Waist (in)", "Inseam (in)", "Hip (in)"],
    rows: [["30", "30", "31", "40"], ["32", "32", "31", "42"], ["34", "34", "32", "44"], ["36", "36", "32", "46"], ["38", "38", "32", "48"]],
    note: "Hems are left long enough to take up. Free hemming at our Colombo studio.",
  },
  blazer: {
    title: "Tailoring",
    head: ["Size", "Chest (in)", "Shoulder (in)", "Sleeve (in)"],
    rows: [["S", "38", "17", "24.5"], ["M", "40", "17.5", "25"], ["L", "42", "18", "25.5"], ["XL", "44", "18.5", "26"], ["XXL", "46", "19", "26.5"]],
    note: "Cut with room to wear over a tee or a shirt. Sleeves can be shortened for free.",
  },
};

export const PRODUCTS = [
  {
    slug: "coastline-linen-shirt",
    sku: "SV-LS01",
    name: "Coastline Linen Shirt",
    colour: "White",
    price: 7900,
    category: "Shirts",
    badge: "Bestseller",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "tops",
    fabric: "100% European flax linen, 165 gsm",
    fit: "Relaxed. True to size.",
    tagline: "A band-collar linen shirt that keeps its cool from the office to the beach road.",
    description:
      "Cut from garment-washed flax linen that breathes in the Colombo heat and gets softer with every wash. A band collar, a curved hem that works tucked or loose, and mother-of-pearl-look buttons. The shirt we reach for most.",
    details: ["Band collar, full button front", "Curved hem, works tucked or untucked", "Garment washed, so it won't shrink", "Corozo-look buttons"],
    care: "Machine wash cold, line dry in the shade. Iron damp, or wear the creases.",
    image: "coastline-linen-shirt",
  },
  {
    slug: "natural-linen-overshirt",
    sku: "SV-OS01",
    name: "Natural Linen Overshirt",
    colour: "Natural",
    price: 9800,
    category: "Shirts",
    badge: "New",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "tops",
    fabric: "Heavy linen, 220 gsm",
    fit: "Boxy. Size down for a closer fit.",
    tagline: "A heavier linen layer for air-conditioned offices and hill-country evenings.",
    description:
      "Somewhere between a shirt and a light jacket. Undyed linen with a dry, slubby hand, a straight boxy cut and two chest pockets. Wear it open over a tee, or buttoned up when the evening cools in Kandy or Nuwara Eliya.",
    details: ["Undyed natural linen", "Two patch chest pockets", "Straight hem, boxy cut", "Wear open as a layer or closed as a shirt"],
    care: "Machine wash cold, line dry. Warm iron if you want it crisp.",
    image: "natural-linen-overshirt",
  },
  {
    slug: "popover-linen-shirt",
    sku: "SV-PO01",
    name: "Popover Linen Shirt",
    colour: "Oat",
    price: 7400,
    category: "Shirts",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "tops",
    fabric: "100% linen, 160 gsm",
    fit: "Relaxed. True to size.",
    tagline: "A half-placket popover in soft oat linen. Pull it on and go.",
    description:
      "Inspired by the kurta-style shirts worn across South Asia for generations: a mandarin collar, a three-button half placket and side vents. Light, easy and made for long, hot days.",
    details: ["Mandarin collar, three-button placket", "Side vents for movement", "Pre-washed for softness", "Longer back hem"],
    care: "Machine wash cold, line dry in the shade.",
    image: "popover-linen-shirt",
  },
  {
    slug: "sage-oxford-shirt",
    sku: "SV-OX01",
    name: "Sage Oxford Shirt",
    colour: "Sage",
    price: 6900,
    category: "Shirts",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "tops",
    fabric: "Long-staple cotton oxford, 140 gsm",
    fit: "Regular. True to size.",
    tagline: "A washed cotton oxford with a button-down collar, in a quiet sage green.",
    description:
      "The office shirt that doesn't look like one. A lighter-weight oxford cloth than most, so it stays comfortable at 32°C, with a soft-roll button-down collar and a single chest pocket.",
    details: ["Button-down collar", "Single chest pocket", "Box pleat at the back", "Lighter oxford cloth for the tropics"],
    care: "Machine wash at 30°C. Tumble dry low or line dry.",
    image: "sage-oxford-shirt",
  },
  {
    slug: "camp-collar-shirt",
    sku: "SV-CC01",
    name: "Camp Collar Shirt",
    colour: "Sand",
    price: 6500,
    category: "Shirts",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "tops",
    fabric: "Linen and viscose blend, 150 gsm",
    fit: "Relaxed, short sleeve.",
    tagline: "Short sleeves, an open collar and a fabric that drapes. Weekend sorted.",
    description:
      "A linen and viscose blend that drapes rather than creases, cut with an open camp collar and a straight hem made to be worn untucked. Over a tee or on its own, from Galle Fort to a Saturday lunch.",
    details: ["Open camp collar", "Short sleeves with a clean hem", "Straight hem, made to wear untucked", "Drapes, resists creasing"],
    care: "Hand wash or gentle cycle, cold. Hang to dry.",
    image: "camp-collar-shirt",
  },
  {
    slug: "pique-knit-polo",
    sku: "SV-PL01",
    name: "Piqué Knit Polo",
    colour: "Sky",
    price: 5400,
    category: "Polos & Tees",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "tops",
    fabric: "Mercerised cotton piqué, 200 gsm",
    fit: "Regular. True to size.",
    tagline: "A sharp, collared knit that's smarter than a tee and cooler than a shirt.",
    description:
      "Mercerised cotton gives this polo a soft sheen and a clean drape. A self-fabric collar that keeps its shape, a three-button placket and no logo anywhere. Ready for meetings, flights and the golf course.",
    details: ["Self-fabric collar that holds its shape", "Three-button placket", "Ribbed cuffs", "No logo"],
    care: "Machine wash cold, inside out. Dry flat.",
    image: "pique-knit-polo",
  },
  {
    slug: "essential-tee",
    sku: "SV-TE01",
    name: "Essential Tee",
    colour: "White",
    price: 2900,
    category: "Polos & Tees",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "tops",
    fabric: "Combed Sri Lankan cotton jersey, 180 gsm",
    fit: "Regular. True to size.",
    tagline: "The white tee, done properly. Knitted and sewn in Sri Lanka.",
    description:
      "Mid-weight combed cotton that's opaque without being heavy, a neat ribbed collar that won't stretch out, and side seams that stay straight after washing. Knitted and sewn by a family-run factory in Biyagama.",
    details: ["Combed cotton jersey, 180 gsm", "Ribbed crew neck, taped shoulders", "Pre-shrunk", "Made in Sri Lanka"],
    care: "Machine wash at 30°C with similar colours. Tumble dry low.",
    image: "essential-tee",
  },
  {
    slug: "everyday-chino",
    sku: "SV-CH01",
    name: "Everyday Chino",
    colour: "Stone",
    price: 8500,
    category: "Trousers",
    badge: "Bestseller",
    options: [{ name: "Waist", values: WAIST }],
    sizeGuide: "waist",
    fabric: "Cotton twill with 2% stretch, 240 gsm",
    fit: "Tapered. True to waist size.",
    tagline: "A tapered chino with a little stretch, for days that don't stop.",
    description:
      "Our most worn trouser. Washed cotton twill with just enough stretch to sit, cycle and travel in, a mid-rise and a gentle taper to the ankle. Dress it up with loafers or down with sneakers.",
    details: ["Mid-rise, tapered leg", "2% stretch for movement", "Slant front pockets, two back welt pockets", "Free hemming at our studio"],
    care: "Machine wash cold, inside out. Line dry.",
    image: "everyday-chino",
  },
  {
    slug: "linen-blazer",
    sku: "SV-BZ01",
    name: "Unstructured Linen Blazer",
    colour: "Sand",
    price: 21500,
    category: "Tailoring",
    options: [{ name: "Size", values: TOPS }],
    sizeGuide: "blazer",
    fabric: "Linen and cotton blend, half lined",
    fit: "Regular. True to size.",
    tagline: "No padding, no stiffness. A blazer made for weddings in the heat.",
    description:
      "A soft, unstructured two-button blazer with natural shoulders and only a half lining, so air moves through it. Patch pockets keep it relaxed. Wear it with the matching chino tone, or over a white tee.",
    details: ["Unstructured, natural shoulder", "Half lined for airflow", "Two-button front, patch pockets", "Free sleeve shortening"],
    care: "Dry clean, or steam to refresh between wears.",
    image: "linen-blazer",
  },
  {
    slug: "weekday-set",
    sku: "SV-SET01",
    name: "The Weekday Set",
    colour: "White & Stone",
    price: 14900,
    compareAt: 16400,
    category: "Sets",
    options: [
      { name: "Shirt", values: TOPS },
      { name: "Waist", values: WAIST },
    ],
    sizeGuide: "tops",
    fabric: "Linen shirt, cotton stretch chino",
    fit: "Relaxed shirt, tapered chino.",
    tagline: "Our two bestsellers together: the Coastline Linen Shirt and the Everyday Chino.",
    description:
      "Five days, one outfit you don't have to think about. The Coastline Linen Shirt in white and the Everyday Chino in stone, in your sizes, packed in a reusable cotton bag. You save LKR 1,500 against buying them separately.",
    details: ["Coastline Linen Shirt, White", "Everyday Chino, Stone", "Save LKR 1,500", "Comes in a reusable cotton bag"],
    care: "Shirt: wash cold, line dry. Chino: wash cold inside out, line dry.",
    image: "weekday-set",
  },
];

const BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));

export function getProduct(slug) {
  return BY_SLUG.get(String(slug || "")) || null;
}

// Checks a chosen size string ("M", or "M / 32" for a set) against the
// product's options. Returns the cleaned values, or null.
export function parseSize(product, size) {
  const parts = String(size ?? "").split("/").map((s) => s.trim());
  if (parts.length !== product.options.length) return null;
  for (let i = 0; i < parts.length; i++) if (!product.options[i].values.includes(parts[i])) return null;
  return parts;
}

export function variantSku(product, parts) {
  return [product.sku, ...parts].join("-");
}

export function publicProduct(p) {
  return {
    ...p,
    images: {
      large: `/assets/img/products/${p.image}-1200.webp`,
      small: `/assets/img/products/${p.image}-600.webp`,
    },
  };
}
