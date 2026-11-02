'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Server, Users, ThumbsUp, Eye, Copy, AlertTriangle, Activity,
  UserPlus, ScrollText, Wifi, Clock3, RefreshCw, ArrowRight, ShieldCheck,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import {
  Badge, Button, EmptyState, Panel, SectionHeader, Spinner, StatCard,
  formatCompact, formatDateTime, formatNumber, humanizeAction, statusTone, timeAgo, cx,
} from './../components';

function MiniRow({ label, value, tone = 'gray' }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-[#2d3038] last:border-0">
      <span className="text-[11px] text-[#9ca3af]">{label}</span>
      <Badge tone={tone}>{value}</Badge>
    </div>
  );
}

export default function OverviewSection({ adminToken, handleAuthError, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminAPI.overview(adminToken);
      setData(result);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminToken, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return <Spinner label="Loading platform overview…" className="py-24" />;
  }

  if (error && !data) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Could not load the overview"
        description={error}
        action={<Button onClick={load}>Try again</Button>}
      />
    );
  }

  if (!data) return null;

  const { servers, users, votes, engagement, attention, recent_users: recentUsers, recent_audit: recentAudit } = data;
  const e7 = engagement.last_7d;
  const e30 = engagement.last_30d;

  return (
    <div>
      <SectionHeader
        title="Platform overview"
        description={`Live operational snapshot · generated ${formatDateTime(data.generated_at)}`}
        actions={(
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        )}
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <StatCard icon={Server} label="Active servers" value={formatNumber(servers.total)} hint={`${servers.deleted} soft-deleted`} accent="#3ca44a" />
        <StatCard icon={Wifi} label="Online now" value={formatNumber(servers.online)} hint={`${servers.offline} offline`} accent="#38bdf8" />
        <StatCard icon={Users} label="Users" value={formatNumber(users.total)} hint={`${users.new_7d} new in 7d`} accent="#a78bfa" />
        <StatCard icon={ThumbsUp} label="Votes 7d" value={formatNumber(votes.last_7d)} hint={`${formatNumber(votes.total)} all time`} accent="#f59e0b" />
        <StatCard icon={Eye} label="Views 7d" value={formatCompact(e7.views)} hint={`${formatCompact(e7.visitors)} unique visitors`} accent="#00d2d3" />
        <StatCard icon={Copy} label="IP copies 7d" value={formatCompact(e7.ip_copies)} hint={`${formatCompact(e7.card_clicks)} card clicks`} accent="#e53935" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <Panel className="xl:col-span-2 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-[#3ca44a]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Engagement</h2>
            </div>
            <Badge tone="green">Live</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[9px] uppercase tracking-widest text-[#6b7280] border-b border-[#2d3038]">
                  <th className="pb-2 font-bold">Metric</th>
                  <th className="pb-2 font-bold text-right">Last 7 days</th>
                  <th className="pb-2 font-bold text-right">Last 30 days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d3038]">
                {[
                  ['Views', e7.views, e30.views],
                  ['Unique visitors', e7.visitors, e30.visitors],
                  ['Card clicks', e7.card_clicks, e30.card_clicks],
                  ['IP copies', e7.ip_copies, e30.ip_copies],
                  ['Outbound link clicks', e7.link_clicks, e30.link_clicks],
                ].map(([label, week, month]) => (
                  <tr key={label}>
                    <td className="py-2.5 text-[#e3e2e7]">{label}</td>
                    <td className="py-2.5 text-right text-[#f3f4f6] font-bold tabular-nums">{formatNumber(week)}</td>
                    <td className="py-2.5 text-right text-[#9ca3af] tabular-nums">{formatNumber(month)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Views', e30.views, '#00d2d3'],
              ['Visitors', e30.visitors, '#3ca44a'],
              ['Card clicks', e30.card_clicks, '#f59e0b'],
              ['IP copies', e30.ip_copies, '#e53935'],
            ].map(([label, value, color]) => (
              <div key={label} className="bg-[#16171b] border border-[#2d3038] rounded p-3">
                <p className="text-[9px] uppercase tracking-widest text-[#6b7280] mb-1">{label}</p>
                <p className="text-lg font-black tabular-nums" style={{ color }}>{formatNumber(value)}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={16} className="text-[#f59e0b]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Needs attention</h2>
          </div>

          <div className="mb-3">
            <MiniRow label="Offline for 7+ days" value={servers.stale_offline} tone={servers.stale_offline ? 'amber' : 'green'} />
            <MiniRow label="Missing descriptions" value={servers.no_description} tone={servers.no_description ? 'amber' : 'green'} />
            <MiniRow label="Duplicate addresses" value={attention.duplicate_addresses.length} tone={attention.duplicate_addresses.length ? 'red' : 'green'} />
            <MiniRow label="No votes yet" value={servers.no_votes} tone={servers.no_votes ? 'amber' : 'green'} />
            <MiniRow label="Suspended users" value={users.suspended} tone={users.suspended ? 'red' : 'green'} />
            <MiniRow label="Never synced" value={servers.never_synced} tone={servers.never_synced ? 'amber' : 'green'} />
          </div>

          <Button variant="secondary" size="sm" className="w-full" onClick={() => onNavigate('servers')}>
            Open server maintenance <ArrowRight size={13} />
          </Button>
        </Panel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <Panel className="p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <UserPlus size={16} className="text-[#a78bfa]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Recent signups</h2>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('users')}>All users</Button>
          </div>
          {recentUsers.length === 0 ? (
            <p className="text-xs text-[#6b7280]">No users yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentUsers.map((user) => (
                <div key={user.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#f3f4f6] truncate">{user.name}</p>
                    <p className="text-[10px] text-[#6b7280] truncate">{user.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {user.email_verified ? <Badge tone="green">verified</Badge> : <Badge tone="gray">unverified</Badge>}
                    <span className="text-[10px] text-[#6b7280]">{timeAgo(user.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <ThumbsUp size={16} className="text-[#f59e0b]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Top servers</h2>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('votes')}>Votes</Button>
          </div>
          {votes.top_servers.length === 0 ? (
            <p className="text-xs text-[#6b7280]">No servers yet.</p>
          ) : (
            <div className="space-y-2.5">
              {votes.top_servers.map((server, index) => (
                <div key={server.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] text-[#6b7280] w-4 shrink-0">{index + 1}.</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#f3f4f6] truncate">{server.name}</p>
                      <p className="text-[10px] text-[#6b7280] truncate">{server.owner_name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={statusTone(server.status)}>{server.status || 'unknown'}</Badge>
                    <span className="text-xs font-bold text-[#3ca44a] tabular-nums">{formatNumber(server.votes)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <ScrollText size={16} className="text-[#38bdf8]" />
              <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Recent admin actions</h2>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('audit')}>Audit log</Button>
          </div>
          {recentAudit.length === 0 ? (
            <p className="text-xs text-[#6b7280]">No admin actions logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentAudit.map((entry) => (
                <div key={entry.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#f3f4f6]">{humanizeAction(entry.action)}</p>
                    <p className="text-[10px] text-[#6b7280] truncate">{entry.admin_email || 'system'}</p>
                  </div>
                  <span className="text-[10px] text-[#6b7280] shrink-0">{timeAgo(entry.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Clock3 size={16} className="text-[#9ca3af]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Sync & sessions</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280] mb-1">Last server sync</p>
              <p className="text-xs text-[#e3e2e7]">{data.last_sync ? timeAgo(data.last_sync) : 'Never'}</p>
              <p className="text-[10px] text-[#6b7280] mt-1">{data.last_sync ? formatDateTime(data.last_sync) : 'Ping worker runs every 3 minutes.'}</p>
            </div>
            <div className="bg-[#16171b] border border-[#2d3038] rounded p-3">
              <p className="text-[9px] uppercase tracking-widest text-[#6b7280] mb-1">Active admin sessions</p>
              <p className="text-xs text-[#e3e2e7]">{data.active_admin_sessions}</p>
              <p className="text-[10px] text-[#6b7280] mt-1">Sessions expire after 30 minutes.</p>
            </div>
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck size={16} className="text-[#3ca44a]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Authentication mix</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ['Google', users.google, 'blue'],
              ['Discord', users.discord, 'purple'],
              ['Password', users.password, 'gray'],
              ['Verified', users.verified, 'green'],
            ].map(([label, value, tone]) => (
              <div key={label} className="bg-[#16171b] border border-[#2d3038] rounded p-3">
                <p className="text-[9px] uppercase tracking-widest text-[#6b7280] mb-1">{label}</p>
                <p className="text-base font-black text-[#f3f4f6] tabular-nums">{formatNumber(value)}</p>
                <Badge tone={tone} className="mt-1">{label}</Badge>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {attention.stale_servers.length > 0 && (
        <Panel className="p-5 mt-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={16} className="text-[#f59e0b]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Stale listings</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[9px] uppercase tracking-widest text-[#6b7280] border-b border-[#2d3038]">
                  <th className="pb-2 font-bold">Server</th>
                  <th className="pb-2 font-bold">Address</th>
                  <th className="pb-2 font-bold text-right">Offline since</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d3038]">
                {attention.stale_servers.map((server) => (
                  <tr key={server.id}>
                    <td className="py-2 text-[#f3f4f6] font-bold">{server.name}</td>
                    <td className="py-2 text-[#9ca3af] font-mono">{server.ip_address}:{server.port}</td>
                    <td className="py-2 text-right text-[#fbbf24]">{formatDateTime(server.offline_since)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={cx('mt-3 text-[10px] text-[#6b7280]')}>
            Use Servers → Resync to check one immediately, or leave the 3-minute worker to update it.
          </div>
        </Panel>
      )}
    </div>
  );
}
