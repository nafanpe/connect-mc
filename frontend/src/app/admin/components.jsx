'use client';

import { useEffect, useState } from 'react';
import { X, Loader2, Copy, Check } from 'lucide-react';

export function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

export function formatCompact(value) {
  const number = Number(value) || 0;
  if (number >= 1000000) return `${(number / 1000000).toFixed(number >= 10000000 ? 0 : 1)}m`;
  if (number >= 1000) return `${(number / 1000).toFixed(number >= 10000 ? 0 : 1)}k`;
  return number.toLocaleString();
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function timeAgo(value) {
  if (!value) return 'never';
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return 'unknown';
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 2592000) return `${Math.floor(seconds / 86400)}d ago`;
  return formatDate(value);
}

export function humanizeAction(action) {
  return String(action || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function statusTone(status) {
  if (status === 'online') return 'green';
  if (status === 'offline') return 'red';
  return 'gray';
}

export function Badge({ children, tone = 'gray', className = '' }) {
  const tones = {
    green: 'bg-[#3ca44a]/15 text-[#6ee27f] border-[#3ca44a]/40',
    red: 'bg-[#e53935]/15 text-[#ff8a85] border-[#e53935]/40',
    amber: 'bg-[#f59e0b]/15 text-[#fbbf24] border-[#f59e0b]/40',
    blue: 'bg-[#38bdf8]/15 text-[#7dd3fc] border-[#38bdf8]/40',
    purple: 'bg-[#a78bfa]/15 text-[#c4b5fd] border-[#a78bfa]/40',
    gray: 'bg-[#22242a] text-[#9ca3af] border-[#2d3038]',
  };

  return (
    <span className={cx(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider whitespace-nowrap',
      tones[tone] || tones.gray,
      className
    )}>
      {children}
    </span>
  );
}

export function Panel({ children, className = '', ...props }) {
  return (
    <div
      className={cx('bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function SectionHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-black text-[#f3f4f6] tracking-tight">{title}</h1>
        {description && <p className="text-sm text-[#9ca3af] mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, accent = '#3ca44a' }) {
  return (
    <Panel className="p-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[10px] text-[#9ca3af] font-bold uppercase tracking-widest mb-1.5 truncate">{label}</p>
        <p className="text-2xl font-black text-[#f3f4f6] leading-none tabular-nums">{value}</p>
        {hint && <p className="text-[11px] text-[#6b7280] mt-2 truncate">{hint}</p>}
      </div>
      {Icon && (
        <div
          className="w-9 h-9 shrink-0 rounded bg-[#22242a] border border-[#2d3038] flex items-center justify-center"
          style={{ color: accent }}
        >
          <Icon size={18} />
        </div>
      )}
    </Panel>
  );
}

export function Spinner({ label = 'Loading…', className = '' }) {
  return (
    <div className={cx('flex items-center justify-center gap-3 text-sm text-[#9ca3af]', className)}>
      <Loader2 size={18} className="animate-spin text-[#3ca44a]" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="text-center py-14 px-6 bg-[#16171b] border border-[#2d3038] border-dashed rounded">
      {Icon && (
        <div className="w-12 h-12 mx-auto rounded bg-[#1b1c20] border border-[#2d3038] flex items-center justify-center text-[#6b7280] mb-3">
          <Icon size={22} />
        </div>
      )}
      <p className="text-sm font-bold text-[#f3f4f6]">{title}</p>
      {description && <p className="text-xs text-[#9ca3af] mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const variants = {
    primary: 'mc-btn',
    secondary: 'mc-btn mc-btn--secondary',
    danger: 'mc-btn mc-btn--danger',
    ghost: 'text-[#9ca3af] hover:text-[#f3f4f6] hover:bg-[#22242a] border border-transparent',
  };
  const sizes = {
    sm: 'text-[10px] px-2.5 py-1.5 gap-1.5',
    md: 'text-xs px-4 py-2.5 gap-2',
    lg: 'text-sm px-5 py-3 gap-2',
  };

  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center font-bold uppercase tracking-wider rounded transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

const inputClass = 'w-full bg-[#16171b] border border-[#2d3038] rounded px-3 py-2 text-sm text-[#f3f4f6] placeholder:text-[#6b7280] focus:outline-none focus:border-[#3ca44a] transition-colors';

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={cx('block space-y-1.5', className)}>
      <span className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-widest block">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-[#6b7280] block">{hint}</span>}
    </label>
  );
}

export function TextInput({ className = '', ...props }) {
  return <input className={cx(inputClass, className)} {...props} />;
}

export function Textarea({ className = '', ...props }) {
  return <textarea className={cx(inputClass, 'min-h-24 resize-y', className)} {...props} />;
}

export function Select({ children, className = '', ...props }) {
  return <select className={cx(inputClass, className)} {...props}>{children}</select>;
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'mt-0.5 relative w-10 h-5 rounded-full border transition-colors shrink-0',
          checked ? 'bg-[#3ca44a] border-[#47c458]' : 'bg-[#22242a] border-[#2d3038]'
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all',
            checked ? 'left-[22px]' : 'left-0.5'
          )}
        />
      </button>
      <span>
        <span className="text-xs font-bold text-[#f3f4f6] block">{label}</span>
        {hint && <span className="text-[11px] text-[#9ca3af] block mt-0.5">{hint}</span>}
      </span>
    </label>
  );
}

export function Modal({ open, onClose, title, children, footer, width = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div className={cx('relative w-full bg-[#1b1c20] border border-[#2d3038] shadow-[0_20px_60px_rgba(0,0,0,0.6)] rounded', width)}>
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#2d3038]">
          <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6]">{title}</h2>
          <button type="button" onClick={onClose} className="text-[#9ca3af] hover:text-[#f3f4f6] transition-colors">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 max-h-[70vh] overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-[#2d3038] flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Pagination({ page, totalPages, onPage, total }) {
  if (!totalPages || totalPages <= 1) {
    return total != null ? <p className="text-[11px] text-[#6b7280]">{formatNumber(total)} result(s)</p> : null;
  }

  return (
    <div className="flex items-center justify-between gap-3 mt-4">
      <p className="text-[11px] text-[#6b7280]">
        Page {page} of {totalPages} · {formatNumber(total)} result(s)
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

export function Sparkline({ data = [], width = 150, height = 40, color = '#3ca44a' }) {
  const values = Array.isArray(data) && data.length ? data.map(Number) : [0];
  const max = Math.max(1, ...values);
  const pad = 3;
  const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;
  const points = values.map((value, index) => {
    const x = pad + index * step;
    const y = height - pad - (Math.max(0, value) / max) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-w-[180px]" role="img" aria-label="Trend">
      <polygon points={`${pad},${height - pad} ${points} ${width - pad},${height - pad}`} fill={color} opacity="0.12" />
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CopyButton({ value, label = 'Copy', className = '' }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value ?? ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard can be blocked; leave the button unchanged.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className={cx('inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#9ca3af] hover:text-[#f3f4f6] transition-colors', className)}
    >
      {copied ? <Check size={12} className="text-[#3ca44a]" /> : <Copy size={12} />}
      {copied ? 'Copied' : label}
    </button>
  );
}

export function KeyValue({ label, children, className = '' }) {
  return (
    <div className={cx('min-w-0', className)}>
      <p className="text-[9px] text-[#6b7280] font-bold uppercase tracking-widest mb-1">{label}</p>
      <div className="text-xs text-[#e3e2e7] break-words">{children}</div>
    </div>
  );
}
