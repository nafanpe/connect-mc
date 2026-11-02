'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Users, Search, RefreshCw, MailCheck, Ban, AlertTriangle, ChevronLeft, Check,
  Server, ThumbsUp,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import { useToast } from '@/context/ToastContext';
import {
  Badge, Button, EmptyState, Field, Modal, Pagination, Panel,
  SectionHeader, Select, Spinner, TextInput, Textarea, formatDate, formatDateTime,
  formatNumber, statusTone, timeAgo, cx,
} from '../components';

function providerBadges(user) {
  return (
    <>
      {user.has_google && <Badge tone="blue">Google</Badge>}
      {user.has_discord && <Badge tone="purple">Discord</Badge>}
      {user.has_password && <Badge tone="gray">password</Badge>}
    </>
  );
}

function SuspendModal({ open, onClose, user, onConfirm, busy }) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={() => { if (!busy) onClose(); }}
      title="Suspend this account?"
      width="max-w-md"
      footer={(
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => onConfirm(reason)}
            disabled={busy || reason.trim().length < 3}
          >
            {busy ? <RefreshCw size={13} className="animate-spin" /> : <Ban size={13} />}
            {busy ? 'Suspending…' : 'Suspend account'}
          </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded p-3">
          <AlertTriangle size={17} className="text-[#fbbf24] shrink-0 mt-0.5" />
          <p className="text-xs text-[#e3e2e7]">
            Suspending blocks sign-in and every authenticated action for{' '}
            <strong>{user?.email}</strong>. Their listings stay in the directory. This is reversible.
          </p>
        </div>
        <Field label="Reason" hint="Stored on the account and shown to the user when they try to sign in.">
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            placeholder="e.g. Vote manipulation across multiple accounts."
            className="min-h-20"
            autoFocus
          />
        </Field>
      </div>
    </Modal>
  );
}

function UserDetail({ id, adminToken, runFresh, handleAuthError, onBack, onChanged }) {
  const { showToast } = useToast();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [suspendOpen, setSuspendOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminAPI.user(id, adminToken);
      setDetail(data);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, adminToken, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const verify = async () => {
    setBusy('verify');
    try {
      const data = await adminAPI.verifyUser(id, adminToken);
      showToast(data.message || 'Email marked as verified.', 'success');
      await load();
      onChanged?.();
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const suspend = async (reason) => {
    setBusy('suspend');
    try {
      const data = await runFresh((token) => adminAPI.suspendUser(id, reason, token));
      if (data) {
        showToast(data.message || 'User suspended.', 'success');
        setSuspendOpen(false);
        await load();
        onChanged?.();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const unsuspend = async () => {
    setBusy('unsuspend');
    try {
      const data = await runFresh((token) => adminAPI.unsuspendUser(id, token));
      if (data) {
        showToast(data.message || 'User unsuspended.', 'success');
        await load();
        onChanged?.();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  if (loading && !detail) return <Spinner label="Loading account…" className="py-24" />;

  if (error && !detail) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Could not load this account"
        description={error}
        action={<Button onClick={onBack}>Back to users</Button>}
      />
    );
  }

  if (!detail) return null;

  const { user, stats, servers, votes } = detail;
  const suspended = Boolean(user.suspended_at);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9ca3af] hover:text-[#f3f4f6] transition-colors"
        >
          <ChevronLeft size={14} /> Back to users
        </button>
        <div className="flex flex-wrap gap-2">
          {!user.email_verified && (
            <Button variant="secondary" size="sm" onClick={verify} disabled={busy === 'verify'}>
              <MailCheck size={13} /> Mark email verified
            </Button>
          )}
          {suspended ? (
            <Button size="sm" onClick={unsuspend} disabled={busy === 'unsuspend'}>
              <Check size={13} /> Unsuspend
            </Button>
          ) : (
            <Button variant="danger" size="sm" onClick={() => setSuspendOpen(true)} disabled={user.role === 'admin'}>
              <Ban size={13} /> Suspend account
            </Button>
          )}
        </div>
      </div>

      <Panel className="p-5 mb-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <h1 className="text-xl md:text-2xl font-black text-[#f3f4f6] tracking-tight break-words">{user.name}</h1>
              {user.role === 'admin' && <Badge tone="amber">admin</Badge>}
              {user.email_verified ? <Badge tone="green">verified</Badge> : <Badge tone="amber">unverified</Badge>}
              {suspended && <Badge tone="red">suspended</Badge>}
            </div>
            <p className="text-xs text-[#9ca3af] font-mono break-all">{user.email}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-3">
              {providerBadges(user)}
              <span className="text-[10px] text-[#6b7280]">· joined {formatDate(user.created_at)}</span>
              <span className="text-[10px] text-[#6b7280]">· last login {user.last_login_at ? timeAgo(user.last_login_at) : 'never'}</span>
            </div>
            {suspended && user.suspended_reason && (
              <p className="text-[11px] text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2 mt-3">
                Suspension reason: {user.suspended_reason}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 shrink-0 w-full lg:w-auto">
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Listings</p>
              <p className="text-lg font-black text-[#3ca44a] tabular-nums">{formatNumber(stats.active_servers)}</p>
              <p className="text-[10px] text-[#6b7280]">{stats.deleted_servers} deleted</p>
            </div>
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Votes cast</p>
              <p className="text-lg font-black text-[#f59e0b] tabular-nums">{formatNumber(stats.votes_cast)}</p>
            </div>
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Account</p>
              <p className="text-xs font-bold text-[#e3e2e7] mt-1">{user.role}</p>
              <p className="text-[10px] text-[#6b7280]">{user.has_google ? 'OAuth' : user.has_discord ? 'OAuth' : 'password'}</p>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Server size={15} className="text-[#3ca44a]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Server listings</h2>
          </div>
          {servers.length === 0 ? (
            <p className="text-xs text-[#6b7280]">This account has no server listings.</p>
          ) : (
            <div className="space-y-2.5">
              {servers.map((server) => (
                <div key={server.id} className="flex items-center justify-between gap-2 border-b border-[#2d3038] last:border-0 pb-2.5 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#f3f4f6] truncate">{server.name}</p>
                    <p className="text-[10px] text-[#6b7280] font-mono truncate">{server.ip_address}:{server.port}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {server.deleted_at && <Badge tone="red">deleted</Badge>}
                    <Badge tone={statusTone(server.status)}>{server.status || 'unknown'}</Badge>
                    <span className="text-[10px] text-[#6b7280] tabular-nums">{formatNumber(server.votes)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <ThumbsUp size={15} className="text-[#f59e0b]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Recent votes cast</h2>
          </div>
          {votes.length === 0 ? (
            <p className="text-xs text-[#6b7280]">This account has not voted yet.</p>
          ) : (
            <div className="space-y-2.5">
              {votes.map((vote) => (
                <div key={vote.id} className="flex items-center justify-between gap-2 border-b border-[#2d3038] last:border-0 pb-2.5 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#f3f4f6] truncate">{vote.server_name || 'deleted server'}</p>
                    <p className="text-[10px] text-[#6b7280]">{formatDateTime(vote.created_at)}</p>
                  </div>
                  {vote.server_deleted_at && <Badge tone="red">deleted</Badge>}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <SuspendModal
        open={suspendOpen}
        onClose={() => setSuspendOpen(false)}
        user={user}
        onConfirm={suspend}
        busy={busy === 'suspend'}
      />
    </div>
  );
}

function UserList({ adminToken, handleAuthError, onSelect }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [provider, setProvider] = useState('');
  const [verified, setVerified] = useState('');
  const [suspended, setSuspended] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminAPI.users({
        q: debouncedQ, provider, verified, suspended, sort, page, limit: 25,
      }, adminToken);
      setData(result);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminToken, debouncedQ, provider, verified, suspended, sort, page, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const resetPage = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2 mb-4">
        <div className="relative xl:col-span-2">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
          <TextInput
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Search name or email…"
            className="pl-9"
          />
        </div>
        <Select value={provider} onChange={resetPage(setProvider)}>
          <option value="">Any provider</option>
          <option value="google">Google</option>
          <option value="discord">Discord</option>
          <option value="oauth">Any OAuth</option>
          <option value="password">Password</option>
        </Select>
        <Select value={verified} onChange={resetPage(setVerified)}>
          <option value="">Any verification</option>
          <option value="true">Verified</option>
          <option value="false">Unverified</option>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Select value={suspended} onChange={resetPage(setSuspended)}>
            <option value="">Any state</option>
            <option value="false">Active</option>
            <option value="true">Suspended</option>
          </Select>
          <Select value={sort} onChange={resetPage(setSort)}>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="name">Name</option>
            <option value="last_login">Last login</option>
          </Select>
        </div>
      </div>

      {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2 mb-3">{error}</p>}

      {loading && !data ? (
        <Spinner label="Loading accounts…" className="py-20" />
      ) : data?.users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No accounts match those filters"
          description="Try a wider search or clear the provider filters."
        />
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[9px] uppercase tracking-widest text-[#6b7280] bg-[#16171b] border-b border-[#2d3038]">
                  <th className="px-3 py-3 font-bold">Account</th>
                  <th className="px-3 py-3 font-bold">Providers</th>
                  <th className="px-3 py-3 font-bold">Status</th>
                  <th className="px-3 py-3 font-bold text-right">Servers</th>
                  <th className="px-3 py-3 font-bold text-right">Votes</th>
                  <th className="px-3 py-3 font-bold text-right">Joined</th>
                  <th className="px-3 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d3038]">
                {data.users.map((user) => (
                  <tr
                    key={user.id}
                    onClick={() => onSelect(user.id)}
                    className={cx('hover:bg-[#22242a]/60 transition-colors cursor-pointer', user.suspended_at && 'opacity-70')}
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#f3f4f6]">{user.name}</span>
                        {user.role === 'admin' && <Badge tone="amber">admin</Badge>}
                      </div>
                      <p className="text-[10px] text-[#6b7280] break-all">{user.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {providerBadges(user)}
                        {!user.has_google && !user.has_discord && !user.has_password && <Badge tone="gray">unknown</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-1">
                        {user.email_verified ? <Badge tone="green">verified</Badge> : <Badge tone="amber">unverified</Badge>}
                        {user.suspended_at && <Badge tone="red">suspended</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right text-[#9ca3af] tabular-nums">{formatNumber(user.server_count)}</td>
                    <td className="px-3 py-3 text-right text-[#9ca3af] tabular-nums">{formatNumber(user.votes_cast)}</td>
                    <td className="px-3 py-3 text-right text-[#6b7280]">{formatDate(user.created_at)}</td>
                    <td className="px-3 py-3 text-right">
                      <Button variant="ghost" size="sm">Inspect</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <div className="px-1">
        <Pagination page={data?.page || 1} totalPages={data?.total_pages || 1} total={data?.total} onPage={setPage} />
      </div>
    </div>
  );
}

export default function UsersSection({ adminToken, runFresh, handleAuthError }) {
  const [selectedId, setSelectedId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  if (selectedId) {
    return (
      <UserDetail
        key={selectedId}
        id={selectedId}
        adminToken={adminToken}
        runFresh={runFresh}
        handleAuthError={handleAuthError}
        onBack={() => setSelectedId(null)}
        onChanged={() => setRefreshKey((value) => value + 1)}
      />
    );
  }

  return (
    <div>
      <SectionHeader
        title="Users"
        description="Search accounts, confirm verification, and suspend abuse without deleting data."
        actions={(
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((value) => value + 1)}>
            <RefreshCw size={13} /> Refresh list
          </Button>
        )}
      />
      <UserList key={refreshKey} adminToken={adminToken} handleAuthError={handleAuthError} onSelect={setSelectedId} />
    </div>
  );
}
