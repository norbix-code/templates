// The shapes the shop works with. The server reads them from Norbix
// (server/catalog.ts) and the browser gets them from /api/catalog.
// Money is always whole cents (EUR): 2490 means €24.90.

export type CategorySlug =
  | 'soldering'
  | 'solder-kits'
  | '3d-printers'
  | 'filaments'
  | '3d-printing-accessories'
  | 'microcontrollers'
  | 'single-board-computers'
  | 'sensors'
  | 'modules'
  | 'motors-robotics'
  | 'learning-kits'
  | 'accessories';

/** The shop's three paths: learn to solder, 3D print, build projects. */
export type Pillar = 'solder' | 'print' | 'build';

/** A blog post as listed (the body comes from /api/posts/:slug). */
export interface PostSummary {
  slug: string;
  title: string;
  summary: string;
  pillar: Pillar;
  themes: string[];
  level: Level;
  minutes: number;
  products: string[];
  bundle?: string;
  publishedAt: number;
}

export interface Post extends PostSummary {
  body: string;
}

export type Level = 'beginner' | 'intermediate' | 'advanced';

/** A maker who shows what they built (a profile, not a sign-in). */
export interface Creator {
  slug: string;
  name: string;
  tagline: string;
  bio: string;
  city: string;
  country: string;
  since: number;
  skills: Pillar[];
}

/** One line of a build's parts list. */
export interface BuildPart {
  sku: string;
  quantity: number;
  /** SKUs that would also work. */
  alternatives: string[];
}

/** A creator's project as listed (the log comes from /api/builds/:slug). */
export interface BuildSummary {
  slug: string;
  creator: string;
  title: string;
  summary: string;
  level: Level;
  status: 'finished' | 'building';
  hours: number;
  started: string;
  finished?: string;
  parts: BuildPart[];
  filaments: string[];
  printHours: number;
  printGrams: number;
  bundle?: string;
  posts: string[];
  publishedAt: number;
}

/** A file a build offers to download (from Norbix Files, via the shop server). */
export interface BuildFile {
  name: string;
  kind: 'print' | 'code' | 'pins' | 'licence';
  bytes: number;
}

export interface Build extends BuildSummary {
  story: string;
  lessons: string;
  printed: string;
  notSold: string;
  filesNote: string;
  /** Empty when the shop has no files storage. */
  files: BuildFile[];
}

export interface Category {
  slug: string;
  title: string;
  blurb: string;
}

export interface Variant {
  id: string;
  sku: string;
  title: string;
  price: number;
  compareAtPrice: number | null;
  /** Units the warehouse can still promise (after open holds). Unknown = undefined. */
  available?: number;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  brand: string;
  category: string;
  kind: string;
  level: Level;
  tags: string[];
  summary: string;
  description: string;
  specs: string[];
  image: string;
  /** A licensed photo, with the credit its licence asks for (else only the drawing). */
  photo?: ProductPhoto;
  featured: boolean;
  variants: Variant[];
}

export interface ProductPhoto {
  url: string;
  author: string;
  licence: string;
  licenceUrl: string;
  source: string;
  /** A preview picture: linked for a local look, not licensed (server/preview.ts). */
  preview?: boolean;
}

export interface BundleItem {
  sku: string;
  quantity: number;
}

export interface Bundle {
  id: string;
  slug: string;
  title: string;
  promise: string;
  description: string;
  level: Level;
  image: string;
  price: number;
  items: BundleItem[];
}

export type PromotionKind = 'coupon' | 'multi-buy' | 'gift';

export interface Promotion {
  title: string;
  kind: PromotionKind;
  /** coupon: the code the customer types (upper case). */
  code?: string;
  percent?: number;
  /** multi-buy: this many different products from `categories` … */
  minDistinct?: number;
  categories?: string[];
  /** gift: … or this much in goods (cents) adds `giftSku` for free. */
  threshold?: number;
  giftSku?: string;
}

export interface MonthlyBox {
  title: string;
  price: number;
  summary: string;
  themes: { month: string; title: string; summary: string }[];
}

export interface Catalog {
  posts: PostSummary[];
  creators: Creator[];
  builds: BuildSummary[];
  /** The language the texts are in (the server answers in the asked one). */
  lang?: 'lt' | 'en';
  categories: Category[];
  products: Product[];
  bundles: Bundle[];
  promotions: Promotion[];
  monthlyBox: MonthlyBox | null;
}

/** One cart line: a single product variant (sku) or a whole bundle (slug). */
export interface CartLine {
  sku?: string;
  bundle?: string;
  quantity: number;
}

export interface PricedLine {
  key: string;
  type: 'item' | 'bundle' | 'gift';
  sku?: string;
  bundle?: string;
  title: string;
  variantTitle: string;
  image: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  discount: number;
  /** What the same things cost one by one (bundles and gifts only). */
  listValue?: number;
}

export type DeliveryMethod = 'locker' | 'courier';
export type Carrier = 'dpd' | 'omniva';

export interface Quote {
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  discountLabel: string;
  shipping: number;
  total: number;
  freeShippingRemaining: number;
  currency: 'EUR';
  /** Units per sku the warehouse must hold for this cart (bundles expanded). */
  demand: Record<string, number>;
}

export interface ParcelLocker {
  id: string;
  code: string;
  carrier: Carrier;
  name: string;
  city: string;
  address: string;
  postalCode: string;
  country: 'LT';
}

export interface DeliveryDetails {
  carrier: Carrier;
  carrierName: string;
  method: DeliveryMethod;
  country: string;
  city: string;
  address: string;
  postalCode: string;
  lockerId?: string;
  lockerName?: string;
}

export interface CheckoutCustomer {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country?: string;
  city?: string;
  address?: string;
  postalCode?: string;
}

export interface CheckoutInput {
  lines: CartLine[];
  coupon?: string;
  giftDeclined?: boolean;
  delivery: DeliveryMethod;
  carrier: Carrier;
  lockerId?: string;
  customer: CheckoutCustomer;
  acceptedTerms: boolean;
  /** Yes to "remind me about this cart if I do not finish paying". */
  remindMe?: boolean;
}

export type OrderStatus = 'awaiting-payment' | 'paid' | 'shipped' | 'cancelled';

export interface OrderView {
  id: string;
  reference: string;
  status: OrderStatus;
  createdAt: string;
  paidAt?: string;
  email: string;
  quote: Quote;
  delivery?: DeliveryDetails;
  tracking?: string;
  source: 'shop' | 'monthly-box';
  /** When unpaid goods go back to the shelf. */
  holdUntil?: string;
  canPay: boolean;
  /** Not paid before its hold ran out: order again (src/domain/orders.ts). */
  expired: boolean;
}

export interface ShopConfig {
  payments: 'simulated' | 'norbix';
  paymentProvider: string | null;
  emailMode: 'sandbox';
  norbixReady: boolean;
}
