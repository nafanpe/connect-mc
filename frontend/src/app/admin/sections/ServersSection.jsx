'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Server, Search, RefreshCw, Eye, Copy, ThumbsUp, Users, ExternalLink,
  Pencil, Trash2, RotateCcw, Calculator, Wifi, MessageSquare, Globe,
  Youtube, ChevronLeft, AlertTriangle, ShieldCheck, StickyNote,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import { useToast } from '@/context/ToastContext';
import {
  Badge, Button, CopyButton, EmptyState, Field, KeyValue, Modal, Pagination,
  Panel, SectionHeader, Select, Sparkline, Spinner, StatCard, TextInput, Textarea,
  Toggle, formatDate, formatDateTime, formatNumber, statusTone, timeAgo, cx,
} from '../components';

const EMPTY_FORM = {
  name: '',
  ip_address: '',
  port: 25565,
  edition: 'java',
  description: '',
  discord_link: '',
  website_link: '',
  youtube_link: '',
  gamemodes: '',
  cracked: false,
  whitelist: false,
  hide_ip: false,
  admin_note: '',
};

function toForm(server) {
  return {
    name: server?.name || '',
    ip_address: server?.ip_address || '',
    port: server?.port || 25565,
    edition: server?.edition || 'java',
    description: server?.description || '',
    discord_link: server?.discord_link || '',
    website_link: server?.website_link || '',
    youtube_link: server?.youtube_link || '',
    gamemodes: Array.isArray(server?.gamemodes) ? server.gamemodes.join(', ') : '',
    cracked: Boolean(server?.cracked),
    whitelist: Boolean(server?.whitelist),
    hide_ip: Boolean(server?.hide_ip),
    admin_note: server?.admin_note || '',
  };
}

function ServerDetail({ id, adminToken, isFresh, runFresh, handleAuthError, onBack, onChanged }) {
  const { showToast } = useToast();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminAPI.server(id, adminToken);
      setDetail(data);
      setForm(toForm(data.server));
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, adminToken, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        port: Number(form.port) || 25565,
        gamemodes: form.gamemodes.split(',').map((item) => item.trim()).filter(Boolean),
      };
      const data = await adminAPI.updateServer(id, payload, adminToken);
      showToast(data.message || 'Server updated.', 'success');
      await load();
      onChanged?.();
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const resync = async () => {
    setBusy('sync');
    try {
      const data = await adminAPI.syncServer(id, adminToken);
      showToast(data.message || 'Server resynced.', 'success');
      await load();
      onChanged?.();
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const recalc = async () => {
    setBusy('recalc');
    try {
      const data = await runFresh((token) => adminAPI.recalculateVotes(id, token));
      if (data) {
        showToast(`Vote count recalculated: ${data.votes}.`, 'success');
        await load();
        onChanged?.();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      const data = await runFresh((token) => adminAPI.deleteServer(id, confirmName, token));
      if (data) {
        showToast(data.message || 'Server deleted.', 'success');
        setDeleteOpen(false);
        setConfirmName('');
        await load();
        onChanged?.();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const restore = async () => {
    setBusy('restore');
    try {
      const data = await runFresh((token) => adminAPI.restoreServer(id, token));
      if (data) {
        showToast(data.message || 'Server restored.', 'success');
        await load();
        onChanged?.();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  if (loading && !detail) return <Spinner label="Loading server…" className="py-24" />;

  if (error && !detail) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Could not load this server"
        description={error}
        action={<Button onClick={onBack}>Back to servers</Button>}
      />
    );
  }

  if (!detail) return null;

  const { server, owner, owner_stats: ownerStats, owner_other_servers: otherServers, analytics, series, votes, vote_rows: voteRows, audit } = detail;
  const deleted = Boolean(server.deleted_at);
  const gamemodes = Array.isArray(server.gamemodes) ? server.gamemodes : [];
  const seriesViews = series.map((point) => point.views);
  const seriesCopies = series.map((point) => point.ip_copies);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9ca3af] hover:text-[#f3f4f6] transition-colors"
        >
          <ChevronLeft size={14} /> Back to servers
        </button>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={resync} disabled={busy === 'sync'}>
            <Wifi size={13} className={busy === 'sync' ? 'animate-pulse' : ''} /> Resync
          </Button>
          <Button variant="secondary" size="sm" onClick={recalc} disabled={busy === 'recalc'}>
            <Calculator size={13} /> Recalc votes
          </Button>
          {deleted ? (
            <Button size="sm" onClick={restore} disabled={busy === 'restore'}>
              <RotateCcw size={13} /> Restore listing
            </Button>
          ) : (
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={13} /> Delete
            </Button>
          )}
        </div>
      </div>

      <Panel className="p-5 mb-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <h1 className="text-xl md:text-2xl font-black text-[#f3f4f6] tracking-tight break-words">{server.name}</h1>
              <Badge tone={statusTone(server.status)}>{server.status || 'unknown'}</Badge>
              {deleted && <Badge tone="red">soft-deleted</Badge>}
              {server.hide_ip && <Badge tone="amber">hidden IP</Badge>}
              {server.whitelist && <Badge tone="blue">whitelist</Badge>}
              {server.cracked && <Badge tone="purple">cracked</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#9ca3af]">
              <span className="font-mono">{server.ip_address}:{server.port}</span>
              <span>·</span>
              <span>{server.edition || 'java'}</span>
              <span>·</span>
              <span>Created {formatDate(server.created_at)}</span>
              {deleted && <span>· deleted {formatDateTime(server.deleted_at)}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {!deleted && (
                <Link
                  href={`/server/${server.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#3ca44a] hover:text-[#47c458]"
                >
                  <ExternalLink size={12} /> Public page
                </Link>
              )}
              <CopyButton value={`${server.ip_address}:${server.port}`} label="Copy address" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0 w-full lg:w-auto">
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Stored votes</p>
              <p className="text-lg font-black text-[#3ca44a] tabular-nums">{formatNumber(server.votes)}</p>
              <p className="text-[10px] text-[#6b7280]">{formatNumber(voteRows)} vote rows</p>
            </div>
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Views 30d</p>
              <p className="text-lg font-black text-[#00d2d3] tabular-nums">{formatNumber(analytics.views)}</p>
              <p className="text-[10px] text-[#6b7280]">{formatNumber(analytics.visitors)} visitors</p>
            </div>
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Card clicks</p>
              <p className="text-lg font-black text-[#f59e0b] tabular-nums">{formatNumber(analytics.card_clicks)}</p>
              <p className="text-[10px] text-[#6b7280]">30 days</p>
            </div>
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">IP copies</p>
              <p className="text-lg font-black text-[#e53935] tabular-nums">{formatNumber(analytics.ip_copies)}</p>
              <p className="text-[10px] text-[#6b7280]">{formatNumber(analytics.link_clicks)} link clicks</p>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <Panel className="p-5 xl:col-span-2">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Pencil size={15} className="text-[#3ca44a]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Edit listing</h2>
            </div>
            <span className="text-[10px] text-[#6b7280]">Status and player counts come from the sync worker.</span>
          </div>

          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Server name">
                <TextInput value={form.name} onChange={(e) => setField('name', e.target.value)} required maxLength={100} />
              </Field>
              <Field label="Edition">
                <Select value={form.edition} onChange={(e) => setField('edition', e.target.value)}>
                  <option value="java">Java</option>
                  <option value="bedrock">Bedrock</option>
                  <option value="crossplay">Crossplay</option>
                </Select>
              </Field>
              <Field label="IP address / host">
                <TextInput value={form.ip_address} onChange={(e) => setField('ip_address', e.target.value)} required className="font-mono" />
              </Field>
              <Field label="Port">
                <TextInput
                  type="number"
                  min={1}
                  max={65535}
                  value={form.port}
                  onChange={(e) => setField('port', e.target.value)}
                  className="font-mono"
                />
              </Field>
            </div>

            <Field label="Description">
              <Textarea value={form.description} onChange={(e) => setField('description', e.target.value)} maxLength={5000} />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Discord link">
                <TextInput value={form.discord_link} onChange={(e) => setField('discord_link', e.target.value)} placeholder="https://discord.gg/…" />
              </Field>
              <Field label="Website link">
                <TextInput value={form.website_link} onChange={(e) => setField('website_link', e.target.value)} placeholder="https://…" />
              </Field>
              <Field label="YouTube link">
                <TextInput value={form.youtube_link} onChange={(e) => setField('youtube_link', e.target.value)} placeholder="https://youtube.com/…" />
              </Field>
            </div>

            <Field label="Gamemodes" hint="Comma-separated. Invalid values are ignored by the server.">
              <TextInput value={form.gamemodes} onChange={(e) => setField('gamemodes', e.target.value)} placeholder="survival, lifesteal, pvp" />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#16171b] border border-[#2d3038] rounded p-4">
              <Toggle
                checked={form.cracked}
                onChange={(value) => setField('cracked', value)}
                label="Cracked"
                hint="Allows non-premium clients."
              />
              <Toggle
                checked={form.whitelist}
                onChange={(value) => setField('whitelist', value)}
                label="Whitelist"
                hint="Server requires approval to join."
              />
              <Toggle
                checked={form.hide_ip}
                onChange={(value) => setField('hide_ip', value)}
                label="Hide IP"
                hint={form.whitelist ? 'Only used when whitelist is on.' : 'Whitelist must be on for this to apply.'}
              />
            </div>

            <Field label="Internal admin note" hint="Visible only in this console. Never shown publicly.">
              <Textarea
                value={form.admin_note}
                onChange={(e) => setField('admin_note', e.target.value)}
                maxLength={2000}
                className="min-h-20"
                placeholder="Context for future moderation, contact attempts, warnings…"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2d3038]">
              <p className="text-[10px] text-[#6b7280]">Editing does not re-ping the server. Use Resync for that.</p>
              <Button type="submit" disabled={saving}>
                {saving ? <RefreshCw size={14} className="animate-spin" /> : <Pencil size={14} />}
                {saving ? 'Saving…' : 'Save changes'}
              </Button>
            </div>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users size={15} className="text-[#a78bfa]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Owner</h2>
            </div>
            <div className="space-y-3">
              <KeyValue label="Name">{owner.name}</KeyValue>
              <KeyValue label="Email"><span className="font-mono text-[11px]">{owner.email}</span></KeyValue>
              <div className="flex flex-wrap gap-1.5">
                {owner.email_verified ? <Badge tone="green">email verified</Badge> : <Badge tone="amber">unverified</Badge>}
                {owner.has_google && <Badge tone="blue">Google</Badge>}
                {owner.has_discord && <Badge tone="purple">Discord</Badge>}
                {owner.has_password && <Badge tone="gray">password</Badge>}
                {owner.suspended_at && <Badge tone="red">suspended</Badge>}
                {owner.role === 'admin' && <Badge tone="amber">admin</Badge>}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-[#16171b] border border-[#2d3038] rounded p-2.5">
                  <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Joined</p>
                  <p className="text-[#e3e2e7]">{formatDate(owner.created_at)}</p>
                </div>
                <div className="bg-[#16171b] border border-[#2d3038] rounded p-2.5">
                  <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Last login</p>
                  <p className="text-[#e3e2e7]">{owner.last_login_at ? timeAgo(owner.last_login_at) : 'never'}</p>
                </div>
                <div className="bg-[#16171b] border border-[#2d3038] rounded p-2.5">
                  <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Active servers</p>
                  <p className="text-[#e3e2e7]">{ownerStats.active_servers}</p>
                </div>
                <div className="bg-[#16171b] border border-[#2d3038] rounded p-2.5">
                  <p className="text-[9px] uppercase tracking-widest text-[#6b7280]">Votes received</p>
                  <p className="text-[#e3e2e7]">{formatNumber(ownerStats.total_votes)}</p>
                </div>
              </div>
              {owner.suspended_at && owner.suspended_reason && (
                <p className="text-[11px] text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2">
                  Suspension reason: {owner.suspended_reason}
                </p>
              )}
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Eye size={15} className="text-[#00d2d3]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">30-day trend</h2>
            </div>
            <Sparkline data={seriesViews} color="#00d2d3" />
            <div className="flex items-center justify-between text-[10px] text-[#6b7280] mt-1">
              <span>Views</span>
              <span>Last 30 days</span>
            </div>
            <div className="mt-3 pt-3 border-t border-[#2d3038]">
              <Sparkline data={seriesCopies} color="#e53935" />
              <div className="flex items-center justify-between text-[10px] text-[#6b7280] mt-1">
                <span>IP copies</span>
                <span>Last 30 days</span>
              </div>
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <StickyNote size={15} className="text-[#f59e0b]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Other servers</h2>
            </div>
            {otherServers.length === 0 ? (
              <p className="text-xs text-[#6b7280]">This owner has no other servers.</p>
            ) : (
              <div className="space-y-2">
                {otherServers.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#e3e2e7] truncate">{item.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.deleted_at && <Badge tone="red">deleted</Badge>}
                      <Badge tone={statusTone(item.status)}>{item.status || 'unknown'}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <ThumbsUp size={15} className="text-[#f59e0b]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Recent votes</h2>
          </div>
          {votes.length === 0 ? (
            <p className="text-xs text-[#6b7280]">No votes yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="text-[9px] uppercase tracking-widest text-[#6b7280] border-b border-[#2d3038]">
                    <th className="pb-2 font-bold">Voter</th>
                    <th className="pb-2 font-bold">IP</th>
                    <th className="pb-2 font-bold text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2d3038]">
                  {votes.map((vote) => (
                    <tr key={vote.id}>
                      <td className="py-2">
                        <p className="text-[#e3e2e7]">{vote.voter_name || 'unknown'}</p>
                        <p className="text-[10px] text-[#6b7280]">{vote.voter_email || '—'}</p>
                      </td>
                      <td className="py-2 font-mono text-[#9ca3af]">{vote.masked_ip || '—'}</td>
                      <td className="py-2 text-right text-[#6b7280]">{timeAgo(vote.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck size={15} className="text-[#3ca44a]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Admin history</h2>
          </div>
          {audit.length === 0 ? (
            <p className="text-xs text-[#6b7280]">No admin actions on this server yet.</p>
          ) : (
            <div className="space-y-2.5">
              {audit.map((entry) => (
                <div key={entry.id} className="border-b border-[#2d3038] last:border-0 pb-2.5 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-[#f3f4f6]">{entry.action.replace(/_/g, ' ')}</p>
                    <span className="text-[10px] text-[#6b7280] shrink-0">{timeAgo(entry.created_at)}</span>
                  </div>
                  <p className="text-[10px] text-[#6b7280]">{entry.admin_email || 'system'}</p>
                  {entry.before && entry.after && (
                    <details className="mt-1">
                      <summary className="text-[10px] text-[#38bdf8] cursor-pointer">Changed fields</summary>
                      <pre className="mt-1 text-[9px] text-[#9ca3af] bg-[#16171b] border border-[#2d3038] rounded p-2 overflow-x-auto">
                        {JSON.stringify({ before: entry.before, after: entry.after }, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel className="p-5 mt-4 border-[#e53935]/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-black uppercase tracking-widest text-[#ff8a85]">Danger zone</h2>
            <p className="text-[11px] text-[#9ca3af] mt-1">
              {deleted
                ? 'Restoring puts this listing back in the public directory immediately.'
                : 'Deleting hides the listing but keeps votes, analytics and audit history. You can restore it later.'}
            </p>
          </div>
          {deleted ? (
            <Button size="sm" onClick={restore} disabled={busy === 'restore'}>
              <RotateCcw size={13} /> Restore listing
            </Button>
          ) : (
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={13} /> Soft-delete server
            </Button>
          )}
        </div>
      </Panel>

      <Modal
        open={deleteOpen}
        onClose={() => { if (busy !== 'delete') { setDeleteOpen(false); setConfirmName(''); } }}
        title="Soft-delete this server?"
        footer={(
          <>
            <Button variant="secondary" size="sm" onClick={() => { setDeleteOpen(false); setConfirmName(''); }} disabled={busy === 'delete'}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={remove} disabled={busy === 'delete' || !confirmName}>
              {busy === 'delete' ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
              {busy === 'delete' ? 'Deleting…' : 'Delete server'}
            </Button>
          </>
        )}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 bg-[#e53935]/10 border border-[#e53935]/30 rounded p-3">
            <AlertTriangle size={17} className="text-[#ff8a85] shrink-0 mt-0.5" />
            <p className="text-xs text-[#e3e2e7]">
              The server will disappear from the public list and detail pages. Votes and analytics
              are preserved, and you can restore it from this page.
            </p>
          </div>
          <Field label={`Type "${server.name}" to confirm`}>
            <TextInput
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={server.name}
              autoFocus
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

function ServerList({ adminToken, handleAuthError, onSelect }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('');
  const [edition, setEdition] = useState('');
  const [deleted, setDeleted] = useState('active');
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
      const result = await adminAPI.servers({
        q: debouncedQ,
        status,
        edition,
        deleted,
        sort,
        page,
        limit: 25,
      }, adminToken);
      setData(result);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminToken, debouncedQ, status, edition, deleted, sort, page, handleAuthError]);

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
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, IP, owner email…"
            className="pl-9"
          />
        </div>
        <Select value={status} onChange={resetPage(setStatus)}>
          <option value="">Any status</option>
          <option value="online">Online</option>
          <option value="offline">Offline</option>
          <option value="unknown">Unknown</option>
        </Select>
        <Select value={edition} onChange={resetPage(setEdition)}>
          <option value="">Any edition</option>
          <option value="java">Java</option>
          <option value="bedrock">Bedrock</option>
          <option value="crossplay">Crossplay</option>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Select value={deleted} onChange={resetPage(setDeleted)}>
            <option value="active">Active</option>
            <option value="only">Deleted</option>
            <option value="include">All</option>
          </Select>
          <Select value={sort} onChange={resetPage(setSort)}>
            <option value="newest">Newest</option>
            <option value="votes">Votes</option>
            <option value="views">Views</option>
            <option value="name">Name</option>
            <option value="last_sync">Last sync</option>
          </Select>
        </div>
      </div>

      {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2 mb-3">{error}</p>}

      {loading && !data ? (
        <Spinner label="Loading servers…" className="py-20" />
      ) : data?.servers.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No servers match those filters"
          description="Try a wider search, or switch the deleted filter to All."
        />
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[9px] uppercase tracking-widest text-[#6b7280] bg-[#16171b] border-b border-[#2d3038]">
                  <th className="px-3 py-3 font-bold">Server</th>
                  <th className="px-3 py-3 font-bold">Owner</th>
                  <th className="px-3 py-3 font-bold">Status</th>
                  <th className="px-3 py-3 font-bold text-right">Votes</th>
                  <th className="px-3 py-3 font-bold text-right">Views 30d</th>
                  <th className="px-3 py-3 font-bold text-right">Created</th>
                  <th className="px-3 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d3038]">
                {data.servers.map((server) => (
                  <tr
                    key={server.id}
                    onClick={() => onSelect(server.id)}
                    className={cx(
                      'hover:bg-[#22242a]/60 transition-colors cursor-pointer',
                      server.deleted_at && 'opacity-70'
                    )}
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#f3f4f6]">{server.name}</span>
                        {server.deleted_at && <Badge tone="red">deleted</Badge>}
                        {server.hide_ip && <Badge tone="amber">hidden IP</Badge>}
                      </div>
                      <p className="text-[10px] text-[#6b7280] font-mono mt-0.5">{server.ip_address}:{server.port} · {server.edition || 'java'}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-[#e3e2e7]">{server.owner_name}</p>
                      <p className="text-[10px] text-[#6b7280]">{server.owner_email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <Badge tone={statusTone(server.status)}>{server.status || 'unknown'}</Badge>
                        <span className="text-[10px] text-[#6b7280]">{server.players_online ?? 0} players</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-[#3ca44a] tabular-nums">{formatNumber(server.votes)}</td>
                    <td className="px-3 py-3 text-right text-[#9ca3af] tabular-nums">{formatNumber(server.views_30d)}</td>
                    <td className="px-3 py-3 text-right text-[#6b7280]">{formatDate(server.created_at)}</td>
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

export default function ServersSection({ adminToken, isFresh, runFresh, handleAuthError }) {
  const [selectedId, setSelectedId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleChanged = () => setRefreshKey((value) => value + 1);

  if (selectedId) {
    return (
      <ServerDetail
        key={selectedId}
        id={selectedId}
        adminToken={adminToken}
        isFresh={isFresh}
        runFresh={runFresh}
        handleAuthError={handleAuthError}
        onBack={() => setSelectedId(null)}
        onChanged={handleChanged}
      />
    );
  }

  return (
    <div>
      <SectionHeader
        title="Servers"
        description="Inspect every listing, edit details, soft-delete, restore, or resync status."
        actions={(
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((value) => value + 1)}>
            <RefreshCw size={13} /> Refresh list
          </Button>
        )}
      />
      <ServerList key={refreshKey} adminToken={adminToken} handleAuthError={handleAuthError} onSelect={setSelectedId} />
    </div>
  );
}
