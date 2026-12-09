import { useRef, useState } from 'react';
import { ArrowLeft, ChefHat, Gift, LineChart, LoaderCircle, LogIn, Smartphone, UserPlus, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../lib/api.js';
import { cx, formData } from '../lib/format.js';
import { LangToggle, Logo } from '../components/ui.jsx';

export default function AuthPage() {
  const { t, signIn, toast, lang } = useApp();
  const [tab, setTab] = useState('signin');
  const [busy, setBusy] = useState(false);
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const passwordInput = useRef(null);

  const run = async (request, onError) => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await request();
      signIn(data);
      toast(`${lang === 'kh' ? 'បានចូលជា' : 'Signed in as'} ${data.user.name}`);
    } catch (err) {
      setBusy(false);
      if (!onError || !onError(err)) toast(err.message, true);
    }
  };

  const submit = path => e => {
    e.preventDefault();
    const fd = formData(e.currentTarget);
    run(
      () => api(path, { method: 'POST', body: fd }),
      path === '/auth/register' && (err => {
        if (err.status !== 409) return false;
        setEmailOrPhone(fd.emailOrPhone || '');
        setTab('signin');
        passwordInput.current?.focus();
        toast(lang === 'kh'
          ? 'គណនីនេះមានរួចហើយ។ សូមចូលគណនី។'
          : 'This account already exists. Please sign in instead.');
        return true;
      })
    );
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      {/* Brand panel */}
      <div className="auth-hero hidden lg:flex relative bg-espresso-950 text-white p-12 flex-col justify-between overflow-hidden">
        <img src="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=70" alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" onError={e => e.currentTarget.remove()} />
        <div className="relative"><Logo dark /></div>
        <div className="relative space-y-4 max-w-md">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider bg-caramel-500/20 text-caramel-400 px-3 py-1 rounded-full">
            <Zap className="w-3.5 h-3.5" />{t('skipLine')}
          </span>
          <h1 className="font-serif text-4xl font-extrabold leading-tight">{t('heroTitle')}</h1>
          <div className="grid grid-cols-3 gap-3 pt-4 text-xs">
            {[[Smartphone, t('roleCustomer')], [ChefHat, t('roleBarista')], [LineChart, t('roleAdmin')]].map(([Icon, label]) => (
              <div key={label} className="auth-role-card rounded-2xl bg-white/10 border border-white/10 p-3 space-y-2">
                <Icon className="w-5 h-5 text-caramel-400" />
                <div className="font-bold">{label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative flex items-center justify-between gap-4">
          <button type="button" onClick={() => window.location.assign('/shop')}
            className="auth-back-button inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-white/10 text-xs font-extrabold text-white hover:bg-caramel-500 hover:border-caramel-500 transition">
            <ArrowLeft className="w-4 h-4" />
            {t('backToWebsite')}
          </button>
          <div className="text-[11px] text-espresso-300">Phnom Penh · KHQR · Bakong</div>
        </div>
      </div>

      {/* Form panel */}
      <div className="min-h-screen min-w-0 flex flex-col">
        <div className="flex items-center justify-between p-4 sm:p-5">
          <div className="lg:hidden"><Logo /></div>
          <div className="ml-auto"><LangToggle /></div>
        </div>
        <div className="flex-1 flex items-center justify-center px-4 py-5 sm:px-5 sm:pb-10">
          <div className="w-full max-w-md min-w-0 space-y-6 animate-fade-in">
            <div className="grid grid-cols-2 bg-espresso-100 rounded-2xl p-1 text-xs font-extrabold" role="tablist">
              {[['signin', t('signIn')], ['signup', t('signUp')]].map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                  className={cx('py-2.5 rounded-xl transition', tab === id ? 'bg-white shadow-xs text-espresso-950' : 'text-espresso-600')}>{label}</button>
              ))}
            </div>

            {tab === 'signin' ? (
              <>
                <div className="space-y-1">
                  <h2 className="font-serif text-3xl font-bold">{t('welcomeBack')}</h2>
                  <p className="text-sm text-espresso-600">{t('signInSub')}</p>
                </div>
                <form onSubmit={submit('/auth/login')} className="space-y-3">
                  <AuthField name="emailOrPhone" label={t('emailOrPhone')} autoComplete="username" value={emailOrPhone} onChange={e => setEmailOrPhone(e.target.value)} />
                  <AuthField name="password" label={t('password')} type="password" autoComplete="current-password" inputRef={passwordInput} />
                  <button type="submit" disabled={busy} aria-busy={busy} className="auth-primary-button w-full py-3 rounded-2xl bg-espresso-950 hover:bg-espresso-800 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2">
                    {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}{t('signInBtn')}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <h2 className="font-serif text-3xl font-bold">{t('signUpHeading')}</h2>
                  <p className="text-sm text-espresso-600">{t('signUpSub')}</p>
                </div>
                <form onSubmit={submit('/auth/register')} className="space-y-3">
                  <AuthField name="name" label={t('fullName')} autoComplete="name" />
                  <AuthField name="emailOrPhone" label={t('emailOrPhone')} autoComplete="username" />
                  <AuthField name="password" label={t('password')} type="password" autoComplete="new-password" minLength={6} />
                  <div className="text-xs text-espresso-700 bg-amber-50 border border-caramel-400/40 rounded-2xl p-3 flex gap-2">
                    <Gift className="w-4 h-4 text-caramel-600 shrink-0" />
                    {/* Static translation text containing <strong>; not user input. */}
                    <span dangerouslySetInnerHTML={{ __html: t('signUpNote') }} />
                  </div>
                  <button type="submit" disabled={busy} aria-busy={busy} className="auth-primary-button w-full py-3 rounded-2xl bg-caramel-500 hover:bg-caramel-600 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2">
                    {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}{t('signUpBtn')}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AuthField({ label, type = 'text', inputRef, ...props }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-espresso-700">{label}</span>
      <input ref={inputRef} type={type} required {...props} className="w-full px-4 py-3 rounded-2xl bg-white border border-espresso-200 text-base sm:text-sm focus:outline-none focus:border-caramel-500 focus:ring-2 focus:ring-caramel-500/20" />
    </label>
  );
}
