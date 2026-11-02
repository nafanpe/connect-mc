'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck, KeyRound, Smartphone, Copy, Check, Download,
  AlertTriangle, ArrowRight, LogIn, RefreshCw,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import { Badge, Button, CopyButton, Field, Panel, TextInput, cx } from './components';

function RecoveryCodes({ codes, onContinue }) {
  const [copied, setCopied] = useState(false);

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable.
    }
  };

  const download = () => {
    const blob = new Blob([
      'ConnectMC admin recovery codes\n',
      'Each code works once. Store these somewhere offline.\n\n',
      ...codes.map((code) => `${code}\n`),
    ], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'connectmc-admin-recovery-codes.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded p-4">
        <AlertTriangle size={18} className="text-[#fbbf24] shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-[#fbbf24] uppercase tracking-wider">Save these now</p>
          <p className="text-xs text-[#e3e2e7] mt-1">
            These ten recovery codes are shown once. Each one works once if you lose access to your
            authenticator app. Store them offline — not in the same place as your phone.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {codes.map((code) => (
          <code
            key={code}
            className="bg-[#16171b] border border-[#2d3038] rounded px-3 py-2 text-xs text-[#f3f4f6] font-mono tracking-wider text-center"
          >
            {code}
          </code>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={copyAll}>
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy all'}
        </Button>
        <Button variant="secondary" size="sm" onClick={download}>
          <Download size={14} /> Download .txt
        </Button>
      </div>

      <Button className="w-full" onClick={onContinue}>
        Continue to verification <ArrowRight size={15} />
      </Button>
    </div>
  );
}

function SetupFlow({ me, onEnabled }) {
  const [step, setStep] = useState('intro');
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminAPI.setupTwoFactor();
      setSetup(data);
      setStep('scan');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const enable = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await adminAPI.enableTwoFactor(code.trim());
      onEnabled?.(data.recovery_codes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (step === 'scan' && setup) {
    return (
      <form onSubmit={enable} className="space-y-5">
        <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
          <div className="bg-white p-2 rounded shrink-0">
            {/* The QR is generated server-side as a data URL. */}
            <img src={setup.qr} alt="Authenticator setup QR code" className="w-[180px] h-[180px]" />
          </div>
          <div className="min-w-0 space-y-2">
            <p className="text-xs text-[#9ca3af] leading-relaxed">
              Scan the QR with Google Authenticator, Authy, 1Password, or any TOTP app.
            </p>
            <p className="text-[10px] uppercase tracking-widest font-bold text-[#6b7280]">Or enter this key manually</p>
            <div className="flex items-center gap-2 bg-[#16171b] border border-[#2d3038] rounded px-3 py-2">
              <code className="text-[11px] text-[#f3f4f6] font-mono break-all flex-1">{setup.secret}</code>
              <CopyButton value={setup.secret} label="Copy" />
            </div>
          </div>
        </div>

        <Field label="Six-digit code from the app" hint="This confirms the authenticator is linked correctly.">
          <TextInput
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            className="text-center text-lg tracking-[0.5em] font-mono"
            autoFocus
          />
        </Field>

        {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2">{error}</p>}

        <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
          {loading ? <RefreshCw size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
          {loading ? 'Verifying…' : 'Enable two-factor authentication'}
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 bg-[#3ca44a]/10 border border-[#3ca44a]/30 rounded p-4">
        <Smartphone size={20} className="text-[#6ee27f] shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-[#6ee27f] uppercase tracking-wider">Authenticator app required</p>
          <p className="text-xs text-[#e3e2e7] mt-1 leading-relaxed">
            We use a free TOTP authenticator instead of SMS. Codes are generated offline on your
            phone, so there is no SIM-swap risk and no monthly provider cost for this platform.
          </p>
        </div>
      </div>

      <ul className="text-xs text-[#9ca3af] space-y-2">
        <li className="flex gap-2"><span className="text-[#3ca44a]">01</span> Install Google Authenticator, Authy, 1Password, or a similar app.</li>
        <li className="flex gap-2"><span className="text-[#3ca44a]">02</span> Scan the QR code on the next screen.</li>
        <li className="flex gap-2"><span className="text-[#3ca44a]">03</span> Enter a code to confirm, then save your recovery codes.</li>
      </ul>

      {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2">{error}</p>}

      <Button className="w-full" onClick={start} disabled={loading}>
        {loading ? <RefreshCw size={15} className="animate-spin" /> : <KeyRound size={15} />}
        {loading ? 'Preparing…' : 'Set up authenticator'}
      </Button>
    </div>
  );
}

function StepUpFlow({ me, onUnlock, onRefresh }) {
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lockedUntil, setLockedUntil] = useState(me.locked_until ? new Date(me.locked_until).getTime() : 0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!lockedUntil || lockedUntil <= Date.now()) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const locked = lockedUntil > now;
  const lockMinutes = locked ? Math.max(1, Math.ceil((lockedUntil - now) / 60000)) : 0;

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await adminAPI.stepUp(code.trim());
      onUnlock(data);
    } catch (err) {
      setError(err.message);
      if (err?.details?.retry_after_seconds) {
        setLockedUntil(Date.now() + Number(err.details.retry_after_seconds) * 1000);
      }
      if (err?.code === 'totp_locked') {
        setCode('');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Badge tone="green"><ShieldCheck size={11} /> 2FA enabled</Badge>
        <span className="text-[10px] text-[#6b7280]">
          {me.recovery_codes_remaining} recovery code{me.recovery_codes_remaining === 1 ? '' : 's'} left
        </span>
      </div>

      <Field
        label={useRecovery ? 'Recovery code' : 'Authenticator code'}
        hint={useRecovery
          ? 'Enter one of the recovery codes you saved when 2FA was enabled.'
          : 'Open your authenticator app and enter the current six-digit code.'}
      >
        <TextInput
          inputMode={useRecovery ? 'text' : 'numeric'}
          autoComplete="one-time-code"
          maxLength={useRecovery ? 12 : 6}
          value={code}
          onChange={(event) => setCode(useRecovery
            ? event.target.value.toUpperCase()
            : event.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder={useRecovery ? 'XXXXX-XXXXX' : '000000'}
          className={useRecovery ? 'font-mono tracking-wider' : 'text-center text-lg tracking-[0.5em] font-mono'}
          autoFocus
        />
      </Field>

      {locked && (
        <p className="text-xs text-[#fbbf24] bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded px-3 py-2">
          Too many attempts. Try again in about {lockMinutes} minute{lockMinutes === 1 ? '' : 's'}.
        </p>
      )}

      {error && !locked && (
        <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2">{error}</p>
      )}

      <Button
        type="submit"
        className="w-full"
        disabled={loading || locked || (!useRecovery && code.length !== 6) || (useRecovery && code.length < 8)}
      >
        {loading ? <RefreshCw size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
        {loading ? 'Verifying…' : 'Unlock admin dashboard'}
      </Button>

      <div className="flex items-center justify-between gap-3 text-[11px]">
        <button
          type="button"
          onClick={() => { setUseRecovery((value) => !value); setCode(''); setError(''); }}
          className="text-[#9ca3af] hover:text-[#f3f4f6] font-bold uppercase tracking-wider transition-colors"
        >
          {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
        </button>
        <button
          type="button"
          onClick={onRefresh}
          className="text-[#6b7280] hover:text-[#9ca3af] flex items-center gap-1 transition-colors"
        >
          <RefreshCw size={11} /> Refresh status
        </button>
      </div>

      <p className="text-[10px] text-[#6b7280] leading-relaxed border-t border-[#2d3038] pt-3">
        Sessions last {me.session_minutes} minutes and are kept in memory only. Reloading this page
        signs you out of the admin console. Destructive actions need a fresh code every{' '}
        {me.fresh_minutes} minutes.
      </p>
    </form>
  );
}

export default function AdminGate({ me, onUnlock, onRefresh, notice }) {
  const providerLabel = me.user.provider === 'discord' ? 'Discord' : 'Google';
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(Boolean(me.two_factor_enabled));
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [recoveryRemaining, setRecoveryRemaining] = useState(me.recovery_codes_remaining || 0);

  const showingRecoveryCodes = recoveryCodes.length > 0;
  const showSetup = !twoFactorEnabled && !showingRecoveryCodes;

  const heading = useMemo(() => {
    if (showSetup) return 'Secure the admin console';
    return 'Two-step verification';
  }, [showSetup]);

  const handleEnabled = (codes) => {
    setRecoveryCodes(codes);
    setRecoveryRemaining(codes.length);
    setTwoFactorEnabled(true);
  };

  const stepUpMe = {
    ...me,
    two_factor_enabled: true,
    recovery_codes_remaining: recoveryRemaining,
  };

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col font-original selection:bg-[#3ca44a] selection:text-[#00320b]">
      <div className="border-b border-[#2d3038] bg-[#0d0e12] px-5 py-3 flex items-center justify-between gap-3">
        <Link href="/" className="text-[11px] text-[#9ca3af] hover:text-[#f3f4f6] uppercase tracking-wider font-bold transition-colors">
          ← Back to ConnectMC
        </Link>
        <Badge tone="amber">Admin</Badge>
      </div>

      <main className="flex-1 flex items-center justify-center p-5">
        <div className="w-full max-w-xl">
          <div className="text-center mb-6">
            <div className="w-12 h-12 mx-auto rounded bg-[#3ca44a] border border-[#47c458] shadow-[0_3px_0_0_#1e5c2b] flex items-center justify-center text-[#00320b] mb-3">
              <ShieldCheck size={24} />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[#f3f4f6]">{heading}</h1>
            <p className="text-xs text-[#9ca3af] mt-1">
              {me.user.email} · verified with {providerLabel}
            </p>
          </div>

          <Panel className="p-5 md:p-6">
            {notice && (
              <p className="text-xs text-[#fbbf24] bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded px-3 py-2 mb-4">
                {notice}
              </p>
            )}

            {showSetup ? (
              <SetupFlow me={me} onEnabled={handleEnabled} />
            ) : showingRecoveryCodes ? (
              <RecoveryCodes
                codes={recoveryCodes}
                onContinue={() => setRecoveryCodes([])}
              />
            ) : (
              <StepUpFlow me={stepUpMe} onUnlock={onUnlock} onRefresh={onRefresh} />
            )}
          </Panel>

          <div className="mt-4 flex items-start gap-2 text-[10px] text-[#6b7280] leading-relaxed">
            <LogIn size={12} className="mt-0.5 shrink-0" />
            <p>
              Access is limited to the site owner&apos;s verified Google or Discord account. Password
              sign-in is disabled for admin accounts, and every action is written to an audit log.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
