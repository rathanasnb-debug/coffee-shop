import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ScanLine, TimerOff } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useCustomer } from './CustomerApp.jsx';
import { api } from '../../lib/api.js';
import { money } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';

export default function KhqrModal() {
  const { t, toast, config } = useApp();
  const { payment, completePayment, cancelPayment, checkout } = useCustomer();
  const { khqr, order, pointsToEarn } = payment;
  const expiresAt = new Date(khqr.expiresAt).getTime();
  const [left, setLeft] = useState(() => Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
  const [expired, setExpired] = useState(false);
  const [simulating, setSimulating] = useState(false);

  // Countdown.
  useEffect(() => {
    const timer = setInterval(() => {
      const s = Math.max(0, Math.round((expiresAt - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setExpired(true);
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  // Poll the server; it also asks Bakong when a token is configured.
  useEffect(() => {
    if (expired) return;
    const poll = setInterval(async () => {
      try {
        const res = await api(`/payments/khqr/${khqr.md5}`);
        if (res.paymentStatus === 'PAID') completePayment(res);
        else if (res.paymentStatus !== 'PENDING') setExpired(true);
      } catch { /* keep waiting through network blips */ }
    }, 3000);
    return () => clearInterval(poll);
  }, [khqr.md5, expired, completePayment]);

  const simulate = async () => {
    setSimulating(true);
    try {
      completePayment(await api(`/payments/khqr/${khqr.md5}/simulate`, { method: 'POST' }));
    } catch (err) {
      setSimulating(false);
      toast(err.message, true);
      if (/expired|cancelled/i.test(err.message)) setExpired(true);
    }
  };

  const regenerate = async () => {
    await cancelPayment();
    checkout();
  };

  return (
    <Modal locked onClose={cancelPayment}>
      <div className="overflow-hidden">
        <div className="bg-rose-600 text-white px-5 py-3 flex items-center justify-between">
          <span className="font-extrabold tracking-wide">KHQR</span>
          <span className="text-[11px] font-bold opacity-90">{t('khqrTitle')}</span>
        </div>
        <div className="p-5 space-y-4 text-center">
          <div>
            <div className="text-xs font-bold text-espresso-600">{khqr.merchantName} · {t('orderNo')} {order.code}</div>
            <div className="font-serif text-4xl font-extrabold text-espresso-950 mt-1">{money(khqr.amount)}</div>
            <div className="text-[11px] font-bold text-amber-800 mt-1">{t('earnPtsPrefix')}{pointsToEarn} {t('earnPtsSuffix')}</div>
          </div>
          <div className="relative mx-auto w-56 h-56 p-3 rounded-2xl border-2 border-dashed border-rose-300 bg-white">
            <QRCodeSVG value={khqr.qrString} level="M" className="w-full h-full" title="KHQR" />
            {expired && (
              <div className="absolute inset-0 rounded-2xl bg-white/95 flex flex-col items-center justify-center gap-3 p-4">
                <TimerOff className="w-8 h-8 text-rose-600" />
                <div className="text-xs font-bold text-espresso-800">{t('khqrExpired')}</div>
                <button type="button" onClick={regenerate} className="px-4 py-2 rounded-xl bg-espresso-950 text-white text-xs font-bold">{t('newQr')}</button>
              </div>
            )}
          </div>
          <div className="text-[11px] text-espresso-600">{t('khqrSubtitle')}</div>
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-espresso-800 bg-espresso-50 rounded-xl py-2 px-3">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
            </span>
            <span>{t('khqrWaiting')}</span>
          </div>
          <div className="text-[11px] text-espresso-500">
            {t('expiresIn')} <span className="font-mono font-extrabold text-espresso-900">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</span>
          </div>
          {config.demoMode && !expired && (
            <button type="button" onClick={simulate} disabled={simulating} className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2">
              <ScanLine className="w-4 h-4" />{t('simulateScanBtn')}
            </button>
          )}
          <button type="button" onClick={cancelPayment} className="w-full py-2.5 rounded-2xl border border-espresso-200 text-xs font-bold text-espresso-700 hover:bg-espresso-50">{t('cancelPayment')}</button>
        </div>
      </div>
    </Modal>
  );
}
