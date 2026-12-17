'use client';

import { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, { type = 'info', duration = 3800 } = {}) => {
      if (!message) return;
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message: String(message), type }]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = {
    showToast,
    dismissToast,
    toast: {
      success: (msg, duration) => showToast(msg, { type: 'success', duration }),
      error: (msg, duration) => showToast(msg, { type: 'error', duration }),
      warning: (msg, duration) => showToast(msg, { type: 'warning', duration }),
      info: (msg, duration) => showToast(msg, { type: 'info', duration }),
    },
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' &&
        toasts.length > 0 &&
        createPortal(
          <div className="ui-toast-stack" role="region" aria-label="Bildirimler" aria-live="polite">
            {toasts.map((item) => {
              const Icon = ICONS[item.type] || Info;
              return (
                <div key={item.id} className={`ui-toast ui-toast--${item.type}`} role="status">
                  <Icon className="ui-toast__icon" size={16} aria-hidden="true" />
                  <span className="ui-toast__message">{item.message}</span>
                  <button
                    type="button"
                    className="ui-toast__close"
                    onClick={() => dismissToast(item.id)}
                    aria-label="Bildirimi kapat"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

const FALLBACK_TOAST = {
  showToast: () => {},
  dismissToast: () => {},
  toast: {
    success: () => {},
    error: () => {},
    warning: () => {},
    info: () => {},
  },
};

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx || FALLBACK_TOAST;
}
