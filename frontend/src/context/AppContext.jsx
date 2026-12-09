import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler, openSocket } from '../lib/api.js';
import { translate, CATEGORY_KEYS } from '../lib/i18n.js';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import Modal from '../components/Modal.jsx';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [bootError, setBootError] = useState(false);
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [lang, setLangState] = useState(() => localStorage.getItem('roast_lang') || 'en');
  const [live, setLive] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const listeners = useRef(new Set());

  // ---------------------------------------------------------------- language
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('roast_lang', lang);
  }, [lang]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const tCat = useCallback(c => translate(lang, CATEGORY_KEYS[c] || c), [lang]);
  const tOpt = useCallback(obj => (lang === 'kh' ? obj.kh : obj.en) || obj.en, [lang]);

  // ------------------------------------------------------------------ toasts
  const toast = useCallback((msg, isError = false) => {
    setToasts(list => {
      if (list.some(x => x.msg === msg && x.isError === isError)) return list;
      const id = Math.random().toString(36).slice(2);
      setTimeout(() => setToasts(current => current.filter(x => x.id !== id)), 3800);
      return [...list, { id, msg, isError }];
    });
  }, []);

  /** Promise-based confirm dialog: `if (await confirm('Delete?')) …` */
  const confirm = useCallback((message, opts = {}) => new Promise(resolve => {
    setConfirmState({ message, ...opts, resolve });
  }), []);

  // --------------------------------------------------------------- session
  const signOut = useCallback(message => {
    setToken(null);
    setUser(null);
    if (message) toast(message, true);
  }, [toast]);

  const signIn = useCallback(({ token, user: u }) => {
    setToken(token);
    setUser(u);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await api('/auth/me');
    setUser(me);
    return me;
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(msg => signOut(msg || 'Please sign in again.'));
  }, [signOut]);

  useEffect(() => {
    (async () => {
      try {
        setConfig(await api('/config'));
      } catch {
        setBootError(true);
        setBooting(false);
        return;
      }
      if (getToken()) {
        try { setUser(await api('/auth/me')); } catch { setToken(null); }
      }
      setBooting(false);
    })();
  }, []);

  // ------------------------------------------------------- live websocket
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    return openSocket({
      onMessage: msg => listeners.current.forEach(fn => fn(msg)),
      onStatus: setLive
    });
  }, [userId]);

  const subscribe = useCallback(fn => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  const value = useMemo(() => ({
    config, user, setUser, booting, bootError, lang, setLang: setLangState, t, tCat, tOpt,
    live, toast, confirm, signIn, signOut, refreshUser, subscribe
  }), [config, user, booting, bootError, lang, t, tCat, tOpt, live, toast, confirm, signIn, signOut, refreshUser, subscribe]);

  return (
    <AppContext.Provider value={value}>
      {children}
      <Toasts toasts={toasts} />
      {confirmState && (
        <ConfirmDialog
          {...confirmState}
          t={t}
          onAnswer={yes => { confirmState.resolve(yes); setConfirmState(null); }}
        />
      )}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);

/** Run `handler` for every live message while the component is mounted. */
export function useLive(handler) {
  const { subscribe } = useApp();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => subscribe(msg => ref.current(msg)), [subscribe]);
}

// -------------------------------------------------------------------------

function Toasts({ toasts }) {
  return (
    <div className="fixed top-3 inset-x-3 sm:inset-x-auto sm:top-auto sm:bottom-5 sm:right-5 z-[70] space-y-2 sm:max-w-sm">
      {toasts.map(x => (
        <div key={x.id} role="status" className={`px-4 py-3 rounded-2xl shadow-lg text-xs font-bold text-white animate-fade-in flex items-start gap-2 ${x.isError ? 'bg-rose-600' : 'bg-espresso-950'}`}>
          {x.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{x.msg}</span>
        </div>
      ))}
    </div>
  );
}

function ConfirmDialog({ message, confirmLabel, danger = true, onAnswer, t }) {
  return (
    <Modal onClose={() => onAnswer(false)}>
      <div className="p-6 space-y-5">
        <div className="flex items-start gap-3">
          <span className={`w-10 h-10 rounded-2xl ${danger ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-700'} flex items-center justify-center shrink-0`}>
            <AlertTriangle className="w-5 h-5" />
          </span>
          <p className="text-sm text-espresso-800 pt-2">{message}</p>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => onAnswer(false)} className="px-4 py-2 rounded-xl border border-espresso-200 text-xs font-bold hover:bg-espresso-50">{t('cancel')}</button>
          <button type="button" autoFocus onClick={() => onAnswer(true)} className={`px-4 py-2 rounded-xl ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-espresso-950 hover:bg-espresso-800'} text-white text-xs font-bold`}>
            {confirmLabel || t('confirm')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
