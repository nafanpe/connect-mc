'use client';

import { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle, AlertTriangle, X } from 'lucide-react';

const ToastContext = createContext();

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    // Auto-remove after 4 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4000);
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      
      {/* Toast Container - Fixed bottom right */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="animate-toast-enter pointer-events-auto flex items-center justify-between gap-3 min-w-[280px] bg-[#1b1c20] border border-[#2d3038] shadow-[0_6px_0_0_#0c0d0e] rounded p-3"
          >
            <div className="flex items-center gap-3">
              {/* Type Indicator */}
              {toast.type === 'success' ? (
                <div className="bg-[#3ca44a]/10 text-[#3ca44a] p-1 rounded">
                  <CheckCircle size={18} strokeWidth={2.5} />
                </div>
              ) : (
                <div className="bg-[#e53935]/10 text-[#e53935] p-1 rounded">
                  <AlertTriangle size={18} strokeWidth={2.5} />
                </div>
              )}
              
              <p className="text-sm font-semibold text-[#f3f4f6] font-sans">
                {toast.message}
              </p>
            </div>

            <button
              onClick={() => removeToast(toast.id)}
              className="text-[#9ca3af] hover:text-[#f3f4f6] transition-colors p-1"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);