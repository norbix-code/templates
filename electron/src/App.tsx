import { BlogPage, PostPage } from './pages/Blog.tsx';
import { BuildPage, CreatorPage, MakersPage } from './pages/Makers.tsx';
import { t } from './i18n.ts';
import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout.tsx';
import { Notice } from './components/ui.tsx';
import { Account, AccountOrder } from './pages/Account.tsx';
import { BundlePage, BundlesPage } from './pages/Bundles.tsx';
import { CartPage } from './pages/Cart.tsx';
import { ComparePage } from './pages/Compare.tsx';
import { Checkout } from './pages/Checkout.tsx';
import { Home } from './pages/Home.tsx';
import { MonthlyBoxPage } from './pages/MonthlyBox.tsx';
import { OrderPage } from './pages/Order.tsx';
import { ProductPage } from './pages/Product.tsx';
import { Recover } from './pages/Recover.tsx';
import { Shop } from './pages/Shop.tsx';
import { Staff } from './pages/Staff.tsx';
import { useStore } from './store.tsx';

export function App() {
  const { pathname } = useLocation();
  const { catalogError, lang } = useStore();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    // Keyed by language: a switch redraws every page in the new language.
    <Layout key={lang}>
      {catalogError ? (
        <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8">
          <Notice tone="error">
            {t('The shop cannot read its catalogue:')} {catalogError}
          </Notice>
        </div>
      ) : null}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/c/:category" element={<Shop />} />
        <Route path="/p/:slug" element={<ProductPage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<PostPage />} />
        <Route path="/makers" element={<MakersPage />} />
        <Route path="/makers/:slug" element={<CreatorPage />} />
        <Route path="/builds/:slug" element={<BuildPage />} />
        <Route path="/bundles" element={<BundlesPage />} />
        <Route path="/b/:slug" element={<BundlePage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders/:token" element={<OrderPage />} />
        <Route path="/account" element={<Account />} />
        <Route path="/account/orders/:id" element={<AccountOrder />} />
        <Route path="/monthly-box" element={<MonthlyBoxPage />} />
        <Route path="/recover" element={<Recover />} />
        <Route path="/staff" element={<Staff />} />
        <Route
          path="*"
          element={
            <p className="py-20 text-center text-fg-muted">
              {t('This page does not exist.')}
            </p>
          }
        />
      </Routes>
    </Layout>
  );
}
