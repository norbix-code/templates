import { Link } from 'react-router-dom';
import { BundleCard, ProductCard } from '../components/Cards.tsx';
import { Spinner } from '../components/ui.tsx';
import { money } from '../domain/format.ts';
import { useStore } from '../store.tsx';

const AISLE_IMAGE: Record<string, string> = {
  microcontrollers: 'arduino-uno-r4-wifi',
  'single-board-computers': 'raspberry-pi-5',
  sensors: 'hc-sr04-ultrasonic-sensor',
  'motors-robotics': 'towerpro-sg90-micro-servo',
  'learning-kits': 'arduino-starter-kit',
  accessories: 'breadboard-830',
};

export function Home() {
  const { catalog } = useStore();
  if (!catalog) return <Spinner />;
  const imageOf = (slug: string) =>
    catalog.products.find((p) => p.slug === AISLE_IMAGE[slug])?.image ??
    catalog.products.find((p) => p.category === slug)?.image;
  return (
    <div className="space-y-12">
      <section className="overflow-hidden rounded-token-lg bg-gradient-to-br from-blue-700 via-blue-800 to-slate-900 text-white shadow-lg">
        <div className="grid items-center gap-6 p-8 sm:p-12 md:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-orange-300">
              Arduino · Raspberry Pi · ESP32 · micro:bit
            </p>
            <h1 className="mt-3 text-4xl font-black leading-tight sm:text-5xl">
              Buy a bundle.{' '}
              <span className="text-orange-400">Start building tonight.</span>
            </h1>
            <p className="mt-4 max-w-xl text-blue-100">
              Boards, sensors and robot parts that are known to work together,
              in bundles with everything you need for the first project. Or pick
              parts one by one: three different sensors or motor parts and you
              get 10% off them.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/bundles"
                className="rounded-token bg-accent px-5 py-3 font-semibold text-white shadow hover:brightness-95"
              >
                See the bundles
              </Link>
              <Link
                to="/monthly-box"
                className="rounded-token bg-white/10 px-5 py-3 font-semibold ring-1 ring-white/30 hover:bg-white/20"
              >
                A new kit every month
              </Link>
            </div>
          </div>
          <img
            src={catalog.bundles[0]?.image}
            alt=""
            className="hidden rounded-token-lg shadow-2xl md:block"
          />
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl font-bold">Bundles: buy one and start</h2>
          <Link to="/bundles" className="text-sm font-semibold text-brand">
            All bundles →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.bundles.slice(0, 3).map((b) => (
            <BundleCard key={b.slug} bundle={b} catalog={catalog} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">Shop by aisle</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {catalog.categories.map((c) => (
            <Link
              key={c.slug}
              to={`/c/${c.slug}`}
              className="group overflow-hidden rounded-token-lg border border-border-token bg-surface shadow-sm hover:shadow-md"
            >
              <img
                src={imageOf(c.slug)}
                alt=""
                className="aspect-[4/3] w-full object-cover"
              />
              <p className="px-3 py-2 text-sm font-semibold group-hover:text-brand">
                {c.title}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">Makers' favourites</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.products
            .filter((p) => p.featured)
            .slice(0, 8)
            .map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
        </div>
      </section>

      {catalog.monthlyBox ? (
        <section className="grid items-center gap-6 rounded-token-lg border border-orange-200 bg-orange-50 p-8 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="text-2xl font-bold">{catalog.monthlyBox.title}</h2>
            <p className="mt-2 max-w-2xl text-fg-muted">
              {catalog.monthlyBox.summary}
            </p>
            <p className="mt-2 text-sm text-fg-muted">
              This month: <strong>{catalog.monthlyBox.themes[0]?.title}</strong>
              , then{' '}
              {catalog.monthlyBox.themes
                .slice(1, 3)
                .map((t) => t.title)
                .join(', ')}{' '}
              …
            </p>
          </div>
          <Link
            to="/monthly-box"
            className="rounded-token bg-accent px-6 py-3 text-center font-semibold text-white"
          >
            {money(catalog.monthlyBox.price)} a month
          </Link>
        </section>
      ) : null}
    </div>
  );
}
