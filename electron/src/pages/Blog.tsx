import { t } from '../i18n.ts';
// The blog: how-to posts that are the heart of the shop. /blog lists them by
// path (solder, print, build) and theme; /blog/:slug shows one post with its
// parts list (add one part or all of them) and the bundle it points to.

import { type ReactNode, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.ts';
import { BundleCard } from '../components/Cards.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PartsPanel } from '../components/PartsPanel.tsx';
import { Breadcrumbs, Spinner } from '../components/ui.tsx';
import { levelLabel } from '../domain/format.ts';
import { PILLARS, THEMES, pillarOf } from '../domain/pillars.ts';
import { findVariant } from '../domain/pricing.ts';
import type { Catalog, Pillar, Post, PostSummary } from '../domain/types.ts';
import { useStore } from '../store.tsx';

const duration = (minutes: number) =>
  minutes >= 90
    ? t('about {n} h', { n: Math.round(minutes / 30) / 2 })
    : t('about {n} min', { n: minutes });

/** A cover made from a project's own parts, on a path's colour. */
export function PartsCollage({
  skus,
  catalog,
  tint,
  label,
  tall = false,
}: {
  skus: string[];
  catalog: Catalog;
  tint: string;
  label?: ReactNode;
  tall?: boolean;
}) {
  const images = [
    ...new Set(
      skus
        .map((sku) => findVariant(catalog, sku)?.product.image)
        .filter((x): x is string => !!x),
    ),
  ].slice(0, 3);
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-token-lg ${tint} ${tall ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}
    >
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          className={`absolute w-[46%] object-contain drop-shadow-sm ${['left-[6%] top-[10%] rotate-[-6deg]', 'right-[6%] top-[6%] rotate-[5deg]', 'bottom-[2%] left-[27%] rotate-[-2deg]'][i]}`}
        />
      ))}
      {label ? (
        <span className="absolute left-3 top-3 flex gap-1.5">{label}</span>
      ) : null}
    </div>
  );
}

/** A post's cover: its parts on its path's colour. */
export function PostCover({
  post,
  catalog,
  tall = false,
}: {
  post: PostSummary;
  catalog: Catalog;
  tall?: boolean;
}) {
  const pillar = pillarOf(post.pillar);
  return (
    <PartsCollage
      skus={post.products}
      catalog={catalog}
      tint={pillar.tint}
      tall={tall}
      label={
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${pillar.chip}`}
        >
          {t(pillar.verb)}
        </span>
      }
    />
  );
}

export function PostCard({
  post,
  catalog,
}: {
  post: PostSummary;
  catalog: Catalog;
}) {
  return (
    <Link to={`/blog/${post.slug}`} className="group flex flex-col">
      <div className="transition duration-300 group-hover:-translate-y-0.5">
        <PostCover post={post} catalog={catalog} />
      </div>
      <p className="eyebrow mt-4">
        {t(levelLabel[post.level])} · {duration(post.minutes)}
      </p>
      <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug text-ink group-hover:text-brand">
        {post.title}
      </h3>
      <p className="mt-1.5 line-clamp-3 text-sm text-fg-muted">
        {post.summary}
      </p>
    </Link>
  );
}

export function BlogPage() {
  const { catalog } = useStore();
  const [params, setParams] = useSearchParams();
  const pillar = params.get('path') as Pillar | null;
  const theme = params.get('theme');
  if (!catalog) return <Spinner />;
  const posts = catalog.posts.filter(
    (p) =>
      (!pillar || p.pillar === pillar) && (!theme || p.themes.includes(theme)),
  );
  const themes = Object.keys(THEMES).filter((k) =>
    catalog.posts.some((p) => p.themes.includes(k)),
  );
  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const chip = (active: boolean) =>
    `rounded-full border px-4 py-2 text-sm font-medium transition ${active ? 'border-ink bg-ink text-white' : 'border-border-token bg-surface text-fg hover:border-ink'}`;
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs items={[['Home', '/'], ['Projects and guides']]} />
      <h1 className="text-[34px] font-semibold text-ink sm:text-[44px]">
        {t('Projects and guides')}
      </h1>
      <p className="mt-2 max-w-2xl text-fg-muted">
        {t(
          'Learn to solder, print the parts, build the thing. Every guide ends with its parts list, so you can start tonight.',
        )}
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <button className={chip(!pillar)} onClick={() => set('path', null)}>
          {t('All')}
        </button>
        {PILLARS.map((p) => (
          <button
            key={p.id}
            className={chip(pillar === p.id)}
            onClick={() => set('path', p.id)}
          >
            {t(p.title)}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {themes.map((k) => (
          <button
            key={k}
            onClick={() => set('theme', theme === k ? null : k)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${theme === k ? 'bg-accent text-white' : 'bg-soft text-fg-muted hover:text-ink'}`}
          >
            #{t(THEMES[k])}
          </button>
        ))}
      </div>
      {posts.length ? (
        <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <PostCard key={p.slug} post={p} catalog={catalog} />
          ))}
        </div>
      ) : (
        <p className="py-16 text-center text-fg-muted">
          {t('No guides here yet.')}
        </p>
      )}
    </div>
  );
}

export function PostPage() {
  const { slug = '' } = useParams();
  const { catalog, lang } = useStore();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    api<Post>(`/api/posts/${slug}`)
      .then((p) => live && setPost(p))
      .catch(() => live && setPost(null));
    return () => {
      live = false;
    };
  }, [slug, lang]);
  if (!catalog || post === undefined) return <Spinner />;
  if (!post)
    return (
      <p className="py-24 text-center text-fg-muted">
        {t('This post does not exist.')}
      </p>
    );
  const bundle = post.bundle
    ? catalog.bundles.find((b) => b.slug === post.bundle)
    : undefined;
  const pillar = pillarOf(post.pillar);
  const more = catalog.posts
    .filter((p) => p.slug !== post.slug)
    .sort(
      (a, b) =>
        Number(b.pillar === post.pillar) - Number(a.pillar === post.pillar),
    )
    .slice(0, 3);
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Breadcrumbs
        items={[['Home', '/'], ['Projects and guides', '/blog'], [post.title]]}
      />
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <article className="min-w-0">
          <p className="eyebrow">
            <span
              className={`mr-2 rounded-full px-2.5 py-1 normal-case tracking-normal ${pillar.chip}`}
            >
              {t(pillar.title)}
            </span>
            {t(levelLabel[post.level])} · {duration(post.minutes)}
          </p>
          <h1 className="mt-4 max-w-3xl text-[32px] font-semibold leading-tight text-ink sm:text-[44px]">
            {post.title}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-fg-muted">{post.summary}</p>
          <div className="mt-8">
            <PostCover post={post} catalog={catalog} tall />
          </div>
          <div className="mt-10 max-w-[720px]">
            <Markdown source={post.body} />
          </div>
        </article>
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <PartsPanel
            catalog={catalog}
            parts={post.products.map((sku) => ({
              sku,
              quantity: 1,
              alternatives: [],
            }))}
          />
          {bundle ? (
            <div className="mt-6">
              <p className="eyebrow mb-3">{t('Or take the bundle')}</p>
              <BundleCard bundle={bundle} catalog={catalog} />
            </div>
          ) : null}
        </aside>
      </div>
      {more.length ? (
        <section className="mt-20">
          <h2 className="mb-6 text-2xl font-bold text-ink">
            {t('Your next project')}
          </h2>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((p) => (
              <PostCard key={p.slug} post={p} catalog={catalog} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
