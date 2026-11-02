'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck, KeyRound, RefreshCw, Monitor, Smartphone, Trash2,
  AlertTriangle, Download, Copy, Check, LockKeyhole, Clock3,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import { useToast } from '@/context/ToastContext';
import {
  Badge, Button, EmptyState, Modal, Panel, SectionHeader, Spinner,
  formatDateTime, timeAgo,
} from '../components';

function RecoveryCodesModal({ open, codes, onClose }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) setCopied(false);
  }, [open]);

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
    <Modal open={open} onClose={onClose} title="New recovery codes" width="max-w-lg">
      <div className="space-y-4">
        <div className="flex items-start gap-3 bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded p-3">
          <AlertTriangle size={17} className="text-[#fbbf24] shrink-0 mt-0.5" />
          <p className="text-xs text-[#e3e2e7]">
            Old recovery codes no longer work. These are shown once — save them offline now.
          </p>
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
          <Button size="sm" onClick={onClose}>I saved them</Button>
        </div>
      </div>
    </Modal>
  );
}

export default function SecuritySection({ me, adminToken, runFresh, handleAuthError }) {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [recoveryRemaining, setRecoveryRemaining] = useState(me.recovery_codes_remaining || 0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminAPI.sessions(adminToken);
      setSessions(data.sessions);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminToken, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const revokeOne = async (session) => {
    if (session.current) return;
    setBusy(session.id);
    try {
      const data = await runFresh((token) => adminAPI.revokeSession(session.id, token));
      if (data) {
        showToast(data.message || 'Session revoked.', 'success');
        await load();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const revokeOthers = async () => {
    setBusy('others');
    try {
      const data = await runFresh((token) => adminAPI.revokeOtherSessions(token));
      if (data) {
        showToast(data.message || 'Other sessions revoked.', 'success');
        await load();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const regenerate = async () => {
    setBusy('recovery');
    try {
      const data = await runFresh((token) => adminAPI.regenerateRecoveryCodes(token));
      if (data) {
        setRecoveryCodes(data.recovery_codes || []);
        setRecoveryRemaining((data.recovery_codes || []).length);
        showToast('New recovery codes generated.', 'success');
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const otherSessions = (sessions || []).filter((session) => !session.current).length;
  const providerLabel = me.user.provider === 'discord' ? 'Discord' : 'Google';

  return (
    <div>
      <SectionHeader
        title="Security"
        description="Two-step verification status, recovery codes, and every live admin session."
        actions={(
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        )}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck size={16} className="text-[#3ca44a]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Account access</h2>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9ca3af]">Two-step verification</span>
              <Badge tone="green"><ShieldCheck size={10} /> enabled</Badge>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9ca3af]">Sign-in provider</span>
              <Badge tone={me.user.provider === 'discord' ? 'purple' : 'blue'}>{providerLabel}</Badge>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9ca3af]">Email verified</span>
              {me.user.email_verified ? <Badge tone="green">yes</Badge> : <Badge tone="red">no</Badge>}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9ca3af]">Password sign-in</span>
              <Badge tone="gray">disabled for admin</Badge>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9ca3af]">Session length</span>
              <span className="text-[11px] text-[#e3e2e7]">{me.session_minutes} minutes</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9ca3af]">Step-up window</span>
              <span className="text-[11px] text-[#e3e2e7]">{me.fresh_minutes} minutes</span>
            </div>
          </div>
        </Panel>

        <Panel className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <KeyRound size={16} className="text-[#f59e0b]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Recovery codes</h2>
            </div>
            <Badge tone={recoveryRemaining > 0 ? 'green' : 'red'}>
              {recoveryRemaining} remaining
            </Badge>
          </div>
          <p className="text-xs text-[#9ca3af] leading-relaxed">
            Recovery codes let you step up if you lose your authenticator app. Each code works once.
            Regenerating invalidates every previous code and requires a fresh identity check.
          </p>
          {recoveryRemaining === 0 && (
            <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2 mt-3">
              You have no recovery codes left. Generate a new set before you lose access to the
              authenticator app.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <Button
              variant={recoveryRemaining === 0 ? 'primary' : 'secondary'}
              size="sm"
              onClick={regenerate}
              disabled={busy === 'recovery'}
            >
              {busy === 'recovery' ? <RefreshCw size={13} className="animate-spin" /> : <KeyRound size={13} />}
              {busy === 'recovery' ? 'Generating…' : 'Generate new codes'}
            </Button>
            <span className="text-[10px] text-[#6b7280]">Requires a step-up from the last {me.fresh_minutes} minutes.</span>
          </div>
        </Panel>
      </div>

      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Monitor size={16} className="text-[#38bdf8]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Active admin sessions</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] text-[#6b7280]">{otherSessions} other session(s)</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={revokeOthers}
              disabled={busy === 'others' || otherSessions === 0}
            >
              {busy === 'others' ? <RefreshCw size={13} className="animate-spin" /> : <LockKeyhole size={13} />}
              Revoke others
            </Button>
          </div>
        </div>

        {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2 mb-3">{error}</p>}

        {loading && !sessions ? (
          <Spinner label="Loading sessions…" className="py-10" />
        ) : !sessions || sessions.length === 0 ? (
          <EmptyState
            icon={Smartphone}
            title="No active sessions"
            description="This should not happen while you are signed in. Reload or verify again."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[9px] uppercase tracking-widest text-[#6b7280] border-b border-[#2d3038]">
                  <th className="pb-2 font-bold">Device</th>
                  <th className="pb-2 font-bold">IP hash</th>
                  <th className="pb-2 font-bold">Started</th>
                  <th className="pb-2 font-bold">Last used</th>
                  <th className="pb-2 font-bold">Expires</th>
                  <th className="pb-2 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d3038]">
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td className="py-3 pr-3 max-w-[280px]">
                      <div className="flex items-center gap-2">
                        {session.current && <Badge tone="green">this device</Badge>}
                      </div>
                      <p className="text-[10px] text-[#9ca3af] mt-0.5 truncate" title={session.user_agent || 'unknown'}>
                        {session.user_agent || 'unknown browser'}
                      </p>
                    </td>
                    <td className="py-3 text-[#9ca3af] font-mono text-[10px]">{session.ip_hash || '—'}</td>
                    <td className="py-3 text-[#9ca3af]">{formatDateTime(session.created_at)}</td>
                    <td className="py-3 text-[#6b7280]">{timeAgo(session.last_used_at)}</td>
                    <td className="py-3 text-[#6b7280]">{formatDateTime(session.expires_at)}</td>
                    <td className="py-3 text-right">
                      {session.current ? (
                        <span className="text-[10px] text-[#6b7280]">Current</span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => revokeOne(session)}
                          disabled={busy === session.id}
                          className="text-[#ff8a85] hover:text-[#ffb3b0]"
                        >
                          {busy === session.id
                            ? <RefreshCw size={12} className="animate-spin" />
                            : <Trash2 size={12} />}
                          Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="mt-4 flex items-start gap-2 text-[10px] text-[#6b7280]">
        <Clock3 size={12} className="mt-0.5 shrink-0" />
        <p>
          Admin sessions expire after {me.session_minutes} minutes and are stored in memory only.
          Revoking a session takes effect immediately. Closing this tab does not revoke it.
        </p>
      </div>

      <RecoveryCodesModal
        open={recoveryCodes.length > 0}
        codes={recoveryCodes}
        onClose={() => setRecoveryCodes([])}
      />
    </div>
  );
}
