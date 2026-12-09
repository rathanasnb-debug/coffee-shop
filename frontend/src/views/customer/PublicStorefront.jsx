import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { LangToggle, Logo, ProductImage } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { cx, money } from '../../lib/format.js';

export default function PublicStorefront() {
  const { config, lang, t, tCat } = useApp();
  const [menu, setMenu] = useState([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    api('/menu')
      .then(items => { if (active) setMenu(items); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  const products = useMemo(() => {
    const query = search.trim().toLowerCase();
    return menu.filter(product =>
      (category === 'All' || product.category === category) &&
      (!query || `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query))
    );
  }, [menu, category, search]);

  const signInLink = (
    <a href="/" className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-espresso-950 text-white text-xs font-extrabold hover:bg-caramel-600 transition">
      {t('signIn')}<ArrowRight className="w-4 h-4" />
    </a>
  );

  return (
    <div className="min-h-screen">
      <header className="bg-white/95 backdrop-blur border-b border-espresso-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <a href="/shop" aria-label="Coffee Shop home"><Logo /></a>
          <div className="flex items-center gap-2 sm:gap-3">
            <LangToggle />
            {signInLink}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 pb-12 space-y-6">
        <section className="hero-3d relative overflow-hidden rounded-3xl bg-espresso-950 text-white p-6 sm:p-8">
          <img
            src="https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=60"
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-20"
            onError={e => e.currentTarget.remove()}
          />
          <div className="relative max-w-2xl space-y-3">
            <span className="inline-flex items-center text-[11px] font-extrabold uppercase tracking-wider bg-caramel-500/25 text-caramel-400 px-3 py-1 rounded-full">
              {t('custTagline')}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-extrabold leading-tight">{t('heroTitle')}</h1>
            <p className="text-sm text-espresso-200">{t('guestStoreNotice')}</p>
            <div className="pt-1">{signInLink}</div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <label className="relative flex-1">
              <span className="sr-only">{t('searchPlaceholder')}</span>
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-espresso-400" />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white border border-espresso-200 text-sm focus:outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-500/20"
              />
            </label>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {['All', ...config.categories].map(item => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
                className={cx(
                  'shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition',
                  category === item
                    ? 'bg-espresso-950 text-white border-espresso-950'
                    : 'bg-white text-espresso-700 border-espresso-200 hover:border-caramel-500'
                )}
              >
                {tCat(item)}
              </button>
            ))}
          </div>

          {error ? (
            <div role="alert" className="text-center py-12 rounded-3xl border border-rose-200 bg-white text-sm text-rose-700 space-y-3">
              <p>{t('menuUnavailable')}</p>
              <button type="button" onClick={() => setReloadKey(key => key + 1)} className="px-4 py-2 rounded-xl bg-espresso-950 text-white text-xs font-extrabold">
                {t('tryAgain')}
              </button>
            </div>
          ) : loading ? (
            <div role="status" className="text-center py-12 text-sm text-espresso-500">{lang === 'kh' ? 'កំពុងផ្ទុកម៉ឺនុយ…' : 'Loading menu…'}</div>
          ) : !products.length ? (
            <div className="text-center py-16 rounded-3xl border border-dashed border-espresso-300 text-sm text-espresso-500">{t('noResults')}</div>
          ) : (
            <div className="perspective-grid grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
              {products.map(product => (
                <article key={product.id} className="menu-card group bg-white rounded-3xl border border-espresso-200 overflow-hidden flex flex-col">
                  <div className="product-visual relative overflow-hidden">
                    <ProductImage product={product} className="h-32 sm:h-40 w-full" />
                    {product.featured && (
                      <span className="absolute top-2.5 left-2.5 text-[10px] font-extrabold uppercase bg-white/95 text-caramel-600 px-2 py-0.5 rounded-full">
                        {t('popular')}
                      </span>
                    )}
                    {product.soldOut && (
                      <span className="absolute inset-0 bg-espresso-950/45 flex items-center justify-center">
                        <span className="text-[11px] font-extrabold uppercase bg-white text-rose-600 px-3 py-1 rounded-full">{t('soldOutBtn')}</span>
                      </span>
                    )}
                  </div>
                  <div className="menu-card-copy p-3 sm:p-4 flex-1 flex flex-col gap-2">
                    <div className="flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-espresso-400">{tCat(product.category)}</div>
                      <h2 className="font-bold text-sm text-espresso-950 leading-snug mt-0.5">{product.name}</h2>
                      <p className="text-xs text-espresso-500 mt-1 line-clamp-2">{product.description}</p>
                    </div>
                    <span className="font-extrabold text-sm text-espresso-950">{money(product.price)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
