// What the whole app shares: the catalogue, the cart (kept in this browser's
// localStorage), the signed-in customer and the shop's settings.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from './api.ts';
import { calculateQuote } from './domain/pricing.ts';
import type { CartLine, Catalog, Quote, ShopConfig } from './domain/types.ts';

export interface Me {
  signedIn: boolean;
  userId?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  isStaff?: boolean;
}

interface Cart {
  lines: CartLine[];
  coupon: string;
  giftDeclined: boolean;
}

interface Store {
  catalog: Catalog | null;
  catalogError: string;
  config: ShopConfig | null;
  me: Me;
  refreshMe: () => Promise<void>;
  reloadCatalog: () => Promise<void>;
  cart: Cart;
  quote: Quote | null;
  quoteError: string;
  count: number;
  add: (line: CartLine) => void;
  setQuantity: (key: string, quantity: number) => void;
  setCart: (cart: Partial<Cart>) => void;
  clearCart: () => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  /** Products to compare side by side (up to 3, by slug). */
  compare: string[];
  toggleCompare: (slug: string) => void;
}

const KEY = 'electron-cart-v1';
const Context = createContext<Store | null>(null);
export const lineKey = (l: CartLine) =>
  l.sku ? `s:${l.sku}` : `b:${l.bundle}`;

function readCart(): Cart {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '');
    if (Array.isArray(value.lines))
      return {
        lines: value.lines,
        coupon: value.coupon ?? '',
        giftDeclined: !!value.giftDeclined,
      };
  } catch {
    // a new cart
  }
  return { lines: [], coupon: '', giftDeclined: false };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [config, setConfig] = useState<ShopConfig | null>(null);
  const [me, setMe] = useState<Me>({ signedIn: false });
  const [cart, setCartState] = useState<Cart>(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [compare, setCompare] = useState<string[]>(() => {
    try {
      const list = JSON.parse(
        localStorage.getItem('electron-compare-v1') ?? '[]',
      );
      return Array.isArray(list)
        ? list.filter((x) => typeof x === 'string').slice(0, 3)
        : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem('electron-compare-v1', JSON.stringify(compare));
  }, [compare]);

  const reloadCatalog = useCallback(async () => {
    try {
      setCatalog(await api<Catalog>('/api/catalog'));
      setCatalogError('');
    } catch (e) {
      setCatalogError((e as Error).message);
    }
  }, []);
  const refreshMe = useCallback(
    async () =>
      setMe(await api<Me>('/api/auth/me').catch(() => ({ signedIn: false }))),
    [],
  );

  useEffect(() => {
    api<Catalog>('/api/catalog').then(setCatalog, (e: Error) =>
      setCatalogError(e.message),
    );
    api<Me>('/api/auth/me').then(setMe, () => setMe({ signedIn: false }));
    api<ShopConfig>('/api/config').then(setConfig, () => undefined);
  }, []);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(cart));
  }, [cart]);

  // The cart is priced in the browser for display; the server prices it again at checkout.
  const { quote, quoteError } = useMemo(() => {
    if (!catalog) return { quote: null, quoteError: '' };
    const known = cart.lines.filter((l) =>
      l.sku
        ? catalog.products.some((p) => p.variants.some((v) => v.sku === l.sku))
        : catalog.bundles.some((b) => b.slug === l.bundle),
    );
    try {
      return {
        quote: calculateQuote(catalog, known, {
          coupon: cart.coupon,
          giftDeclined: cart.giftDeclined,
          allowShortStock: true,
          recoveryCodeValid: true,
        }),
        quoteError: '',
      };
    } catch (e) {
      return {
        quote: calculateQuote(catalog, known, {
          giftDeclined: cart.giftDeclined,
          allowShortStock: true,
        }),
        quoteError: (e as Error).message,
      };
    }
  }, [catalog, cart]);

  const value: Store = {
    catalog,
    catalogError,
    config,
    me,
    refreshMe,
    reloadCatalog,
    cart,
    quote,
    quoteError,
    count: cart.lines.reduce((n, l) => n + l.quantity, 0),
    add: (line) => {
      setCartState((c) => {
        const key = lineKey(line);
        const found = c.lines.find((l) => lineKey(l) === key);
        const lines = found
          ? c.lines.map((l) =>
              lineKey(l) === key
                ? { ...l, quantity: Math.min(20, l.quantity + line.quantity) }
                : l,
            )
          : [...c.lines, line];
        return { ...c, lines };
      });
      setCartOpen(true);
    },
    setQuantity: (key, quantity) =>
      setCartState((c) => ({
        ...c,
        lines:
          quantity < 1
            ? c.lines.filter((l) => lineKey(l) !== key)
            : c.lines.map((l) =>
                lineKey(l) === key
                  ? { ...l, quantity: Math.min(20, quantity) }
                  : l,
              ),
      })),
    setCart: (partial) => setCartState((c) => ({ ...c, ...partial })),
    clearCart: () =>
      setCartState({ lines: [], coupon: '', giftDeclined: false }),
    cartOpen,
    setCartOpen,
    compare,
    toggleCompare: (slug) =>
      setCompare((list) =>
        list.includes(slug)
          ? list.filter((s) => s !== slug)
          : [...list, slug].slice(-3),
      ),
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error('useStore outside StoreProvider');
  return store;
}
