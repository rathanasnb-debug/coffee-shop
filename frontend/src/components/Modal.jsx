import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Bottom sheet on phones, centered dialog on larger screens.
 * `locked` keeps Escape and backdrop clicks from closing it (used while paying).
 */
export default function Modal({ children, onClose, wide = false, locked = false }) {
  useEffect(() => {
    if (locked) return;
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, locked]);

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-espresso-950/60 flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onMouseDown={e => { if (!locked && e.target === e.currentTarget) onClose(); }}
    >
      <div role="dialog" aria-modal="true" className={`bg-white w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} max-h-[94vh] overflow-y-auto thin-scroll rounded-t-3xl sm:rounded-3xl shadow-2xl`}>
        {children}
      </div>
    </div>,
    document.body
  );
}
