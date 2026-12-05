'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import {
  LayoutDashboard, Server, Users, ThumbsUp, ScrollText, ShieldCheck,
  LogOut, ExternalLink, LockKeyhole, Clock3, ShieldAlert, KeyRound, RefreshCw,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import { useToast } from '@/context/ToastContext';
import {
  Badge, Button, Field, Modal, TextInput, cx, formatDateTime,
} from './components';
import OverviewSection from './sections/OverviewSection';
import ServersSection from './sections/ServersSection';
import UsersSection from './sections/UsersSection';
import VotesSection from './sections/VotesSection';
import AuditSection from './sections/AuditSection';
import SecuritySection from './sections/SecuritySection';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, description: 'Platform health at a glance.' },
  { id: 'servers', label: 'Servers', icon: Server, description: 'Inspect, edit, soft-delete and restore listings.' },
  { id: 'users', label: 'Users', icon: Users, description: 'Accounts, verification and suspensions.' },
  { id: 'votes', label: 'Votes', icon: ThumbsUp, description: 'Recent votes and possible abuse clusters.' },
  { id: 'audit', label: 'Audit', icon: ScrollText, description: 'Append-only record of every admin action.' },
  { id: 'security', label: 'Security', icon: ShieldCheck, description: 'Two-factor status and active admin sessions.' },
];

function ReVerifyModal({ open, onClose, onVerified }) {
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setCode('');
      setError('');
      setUseRecovery(false);
    }
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await adminAPI.stepUp(code.trim());
      onVerified(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Confirm it is you"
      width="max-w-md"
      footer={(
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            onClick={submit}
            disabled={loading || (!useRecovery && code.length !== 6) || (useRecovery && code.length < 8)}
          >
            {loading ? <RefreshCw size={13} className="animate-spin" /> : <KeyRound size={13} />}
            {loading ? 'Verifying…' : 'Verify'}
          </Button>
        </>
      )}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-start gap-3 bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded p-3">
          <ShieldAlert size={17} className="text-[#fbbf24] shrink-0 mt-0.5" />
          <p className="text-xs text-[#e3e2e7]">
            Destructive actions need a step-up from the last 10 minutes. Enter a fresh code to
            continue.
          </p>
        </div>

        <Field label={useRecovery ? 'Recovery code' : 'Authenticator code'}>
          <TextInput
            inputMode={useRecovery ? 'text' : 'numeric'}
            autoComplete="one-time-code"
            autoFocus
            maxLength={useRecovery ? 12 : 6}
            value={code}
            onChange={(event) => setCode(useRecovery
              ? event.target.value.toUpperCase()
              : event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder={useRecovery ? 'XXXXX-XXXXX' : '000000'}
            className={useRecovery ? 'font-mono tracking-wider' : 'text-center text-lg tracking-[0.5em] font-mono'}
          />
        </Field>

        {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2">{error}</p>}

        <button
          type="button"
          onClick={() => { setUseRecovery((value) => !value); setCode(''); setError(''); }}
          className="text-[11px] text-[#9ca3af] hover:text-[#f3f4f6] font-bold uppercase tracking-wider transition-colors"
        >
          {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
        </button>
      </form>
    </Modal>
  );
}

export default function AdminShell({ me, session, adminToken, onSessionUpdate, onLock }) {
  const { showToast } = useToast();
  const [active, setActive] = useState('overview');
  const [now, setNow] = useState(() => Date.now());
  const [reVerifyOpen, setReVerifyOpen] = useState(false);
  const tokenRef = useRef(adminToken);
  const verifyResolverRef = useRef(null);

  useEffect(() => {
    tokenRef.current = adminToken;
  }, [adminToken]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(timer);
  }, []);

  const expiresAt = new Date(session.expires_at).getTime();
  const freshUntil = new Date(session.fresh_until).getTime();
  const isFresh = freshUntil > now;
  const minutesLeft = Math.max(0, Math.ceil((expiresAt - now) / 60000));

  useEffect(() => {
    if (expiresAt <= now) {
      onLock('Your admin session expired. Verify again to continue.');
    }
  }, [expiresAt, now, onLock]);

  // Stable so section data fetches do not restart on every session tick.
  const handleAuthError = useCallback((error) => {
    const sessionCodes = new Set([
      'admin_session_expired',
      'admin_session_required',
      'admin_session_invalid',
      'login_required',
      'admin_required',
      'admin_oauth_only',
      'admin_email_unverified',
    ]);

    if ((error?.status === 401 || error?.status === 403) && sessionCodes.has(error.code)) {
      onLock(error.message);
      return true;
    }
    return false;
  }, [onLock]);

  const openReVerify = useCallback(() => {
    setReVerifyOpen(true);
    return new Promise((resolve) => {
      verifyResolverRef.current = resolve;
    });
  }, []);

  const closeReVerify = () => {
    setReVerifyOpen(false);
    verifyResolverRef.current?.(null);
    verifyResolverRef.current = null;
  };

  const handleReVerified = (data) => {
    onSessionUpdate(data);
    setReVerifyOpen(false);
    verifyResolverRef.current?.(data.token);
    verifyResolverRef.current = null;
    showToast('Identity confirmed. You can continue.', 'success');
  };

  /**
   * Runs a destructive action with a token that is guaranteed to be fresh.
   * If the current session is older than 10 minutes, the step-up modal is
   * shown first and the action receives the new token.
   */
  const runFresh = useCallback(async (action) => {
    let token = tokenRef.current;
    if (!isFresh) {
      token = await openReVerify();
      if (!token) return null;
    }
    return action(token);
  }, [isFresh, openReVerify]);

  const handleExit = () => {
    onLock(null);
  };

  const handleLogout = async () => {
    try {
      await adminAPI.logout(adminToken);
    } catch {
      // The session may already be expired; cookie cleanup still matters.
    }
    Cookies.remove('token');
    Cookies.remove('username');
    window.location.href = '/';
  };

  const current = NAV_ITEMS.find((item) => item.id === active) || NAV_ITEMS[0];

  const sectionProps = {
    me,
    adminToken,
    isFresh,
    runFresh,
    handleAuthError,
  };

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] font-original flex flex-col lg:flex-row selection:bg-[#3ca44a] selection:text-[#00320b]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#0d0e12] border-r border-[#2d3038] flex-col shrink-0 min-h-screen sticky top-0 max-h-screen">
        <div className="p-5 border-b border-[#2d3038]">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded bg-[#3ca44a] border border-[#47c458] shadow-[0_2px_0_0_#1e5c2b] flex items-center justify-center text-[#00320b]">
              <ShieldCheck size={19} />
            </div>
            <div>
              <p className="font-black text-sm tracking-wider uppercase text-[#f3f4f6] leading-tight">
                Connect<span className="text-[#3ca44a]">MC</span>
              </p>
              <p className="text-[9px] text-[#f59e0b] uppercase tracking-[0.2em] font-bold">Admin console</p>
            </div>
          </Link>
        </div>

        <nav className="p-3 flex-1 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const selected = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item.id)}
                className={cx(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded text-left transition-colors border',
                  selected
                    ? 'bg-[#1b1c20] text-[#3ca44a] border-[#2d3038] shadow-[inset_3px_0_0_0_#3ca44a]'
                    : 'text-[#9ca3af] hover:text-[#f3f4f6] hover:bg-[#1b1c20] border-transparent'
                )}
              >
                <Icon size={16} className="shrink-0" />
                <span className="text-[11px] font-bold uppercase tracking-wider">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#2d3038]">
            <Link
              href="/"
              target="_blank"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-[#9ca3af] hover:text-[#f3f4f6] hover:bg-[#1b1c20] transition-colors"
            >
              <ExternalLink size={16} className="shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider">View public site</span>
            </Link>
          </div>
        </nav>

        <div className="p-3 border-t border-[#2d3038]">
          <div className="bg-[#1b1c20] border border-[#2d3038] rounded p-3">
            <p className="text-xs font-bold text-[#f3f4f6] truncate">{me.user.name}</p>
            <p className="text-[10px] text-[#9ca3af] truncate">{me.user.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <Badge tone="green"><ShieldCheck size={10} /> 2FA</Badge>
              <Badge tone={me.user.provider === 'discord' ? 'purple' : 'blue'}>
                {me.user.provider}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <Button variant="secondary" size="sm" onClick={handleExit} title="Lock the admin console but stay signed in">
                <LockKeyhole size={12} /> Lock
              </Button>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                <LogOut size={12} /> Logout
              </Button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar + tabs */}
      <div className="lg:hidden sticky top-0 z-40 bg-[#0d0e12] border-b border-[#2d3038]">
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-[#3ca44a] border border-[#47c458] flex items-center justify-center text-[#00320b]">
              <ShieldCheck size={16} />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-[#f3f4f6]">
                Connect<span className="text-[#3ca44a]">MC</span> Admin
              </p>
              <p className="text-[9px] text-[#9ca3af]">{me.user.email}</p>
            </div>
          </Link>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={handleExit}><LockKeyhole size={13} /></Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}><LogOut size={13} /></Button>
          </div>
        </div>
        <div className="flex gap-1 overflow-x-auto px-2 pb-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item.id)}
                className={cx(
                  'flex items-center gap-1.5 px-3 py-2 rounded whitespace-nowrap text-[10px] font-bold uppercase tracking-wider border transition-colors',
                  active === item.id
                    ? 'bg-[#1b1c20] text-[#3ca44a] border-[#2d3038]'
                    : 'text-[#9ca3af] border-transparent'
                )}
              >
                <Icon size={13} /> {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <main className="flex-1 min-w-0 p-4 md:p-7 lg:p-9 overflow-x-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6 pb-5 border-b border-[#2d3038]">
          <div>
            <p className="text-[10px] text-[#6b7280] font-bold uppercase tracking-[0.2em] mb-1">{current.label}</p>
            <p className="text-xs text-[#9ca3af]">{current.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] text-[#9ca3af] bg-[#1b1c20] border border-[#2d3038] rounded px-2.5 py-1.5">
              <Clock3 size={11} /> {minutesLeft}m left
            </span>
            {isFresh ? (
              <Badge tone="green"><ShieldCheck size={10} /> Step-up fresh</Badge>
            ) : (
              <Button variant="secondary" size="sm" onClick={openReVerify}>
                <ShieldAlert size={12} /> Re-verify
              </Button>
            )}
          </div>
        </div>

        {active === 'overview' && <OverviewSection {...sectionProps} onNavigate={setActive} />}
        {active === 'servers' && <ServersSection {...sectionProps} />}
        {active === 'users' && <UsersSection {...sectionProps} />}
        {active === 'votes' && <VotesSection {...sectionProps} />}
        {active === 'audit' && <AuditSection {...sectionProps} />}
        {active === 'security' && <SecuritySection {...sectionProps} />}

        <footer className="mt-10 pt-4 border-t border-[#2d3038] text-[10px] text-[#4b5563] flex flex-wrap justify-between gap-2">
          <span>Session started {formatDateTime(session.created_at)}. Stored in memory only.</span>
          <span>Every action is audited.</span>
        </footer>
      </main>

      <ReVerifyModal
        open={reVerifyOpen}
        onClose={closeReVerify}
        onVerified={handleReVerified}
      />
    </div>
  );
}
