'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ThumbsUp, Search, RefreshCw, Trash2, AlertTriangle, ShieldAlert,
  TrendingUp, Network, Server,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import { useToast } from '@/context/ToastContext';
import {
  Badge, Button, EmptyState, Modal, Pagination, Panel, SectionHeader,
  Select, Spinner, TextInput, formatDateTime, formatNumber, timeAgo,
} from '../components';

function DeleteVoteModal({ open, onClose, vote, onConfirm, busy }) {
  return (
    <Modal
      open={open}
      onClose={() => { if (!busy) onClose(); }}
      title="Delete this vote?"
      width="max-w-md"
      footer={(
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="danger" size="sm" onClick={onConfirm} disabled={busy}>
            {busy ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
            {busy ? 'Deleting…' : 'Delete vote'}
          </Button>
        </>
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3 bg-[#e53935]/10 border border-[#e53935]/30 rounded p-3">
          <AlertTriangle size={17} className="text-[#ff8a85] shrink-0 mt-0.5" />
          <p className="text-xs text-[#e3e2e7]">
            This removes the vote row and decrements the server&apos;s stored vote count by one.
            The action is audited and cannot be undone.
          </p>
        </div>
        {vote && (
          <dl className="text-xs bg-[#16171b] border border-[#2d3038] rounded p-3 space-y-1.5">
            <div className="flex justify-between gap-3">
              <dt className="text-[#6b7280]">Server</dt>
              <dd className="text-[#e3e2e7] text-right">{vote.server_name || 'deleted server'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6b7280]">Voter</dt>
              <dd className="text-[#e3e2e7] text-right">{vote.voter_email || vote.voter_name || 'unknown'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6b7280]">IP</dt>
              <dd className="text-[#e3e2e7] text-right font-mono">{vote.masked_ip || '—'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6b7280]">When</dt>
              <dd className="text-[#e3e2e7] text-right">{formatDateTime(vote.created_at)}</dd>
            </div>
          </dl>
        )}
      </div>
    </Modal>
  );
}

export default function VotesSection({ adminToken, runFresh, handleAuthError }) {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [range, setRange] = useState('30d');
  const [page, setPage] = useState(1);
  const [selectedVote, setSelectedVote] = useState(null);
  const [busy, setBusy] = useState(false);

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
      const result = await adminAPI.votes({
        q: debouncedQ, range, page, limit: 30,
      }, adminToken);
      setData(result);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminToken, debouncedQ, range, page, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async () => {
    if (!selectedVote) return;
    setBusy(true);
    try {
      const result = await runFresh((token) => adminAPI.deleteVote(selectedVote.id, token));
      if (result) {
        showToast(result.message || 'Vote deleted.', 'success');
        setSelectedVote(null);
        await load();
      }
    } catch (err) {
      if (!handleAuthError(err)) showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Votes"
        description="Recent votes, top listings, and repeat IP clusters that may indicate manipulation."
        actions={(
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
        <div className="relative sm:col-span-2">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
          <TextInput
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Search server, voter name, or email…"
            className="pl-9"
          />
        </div>
        <Select
          value={range}
          onChange={(event) => { setRange(event.target.value); setPage(1); }}
        >
          <option value="24h">Last 24 hours</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="all">All time</option>
        </Select>
      </div>

      {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2 mb-3">{error}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <Panel className="p-5 xl:col-span-2">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp size={15} className="text-[#f59e0b]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Top servers by 30-day votes</h2>
          </div>
          {!data ? (
            <Spinner label="Loading…" className="py-6" />
          ) : data.top_servers.length === 0 ? (
            <p className="text-xs text-[#6b7280]">No server activity yet.</p>
          ) : (
            <div className="space-y-2">
              {data.top_servers.map((server, index) => (
                <div key={server.id} className="flex items-center justify-between gap-3 border-b border-[#2d3038] last:border-0 pb-2 last:pb-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] text-[#6b7280] w-4 shrink-0">{index + 1}.</span>
                    <Server size={12} className="text-[#6b7280] shrink-0" />
                    <span className="text-xs text-[#e3e2e7] truncate">{server.name}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-[10px]">
                    <span className="text-[#9ca3af]">30d <strong className="text-[#3ca44a]">{formatNumber(server.votes_30d)}</strong></span>
                    <span className="text-[#6b7280]">stored {formatNumber(server.stored_votes)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Network size={15} className="text-[#e53935]" />
            <h2 className="text-xs font-black uppercase tracking-widest text-[#f3f4f6]">Repeat IP clusters</h2>
          </div>
          <p className="text-[10px] text-[#6b7280] mb-3">3 or more votes from one IP in the last 7 days.</p>
          {!data ? (
            <Spinner label="Loading…" className="py-6" />
          ) : data.clusters.length === 0 ? (
            <p className="text-xs text-[#6b7280]">No suspicious clusters found.</p>
          ) : (
            <div className="space-y-2">
              {data.clusters.map((cluster) => (
                <div key={`${cluster.masked_ip}-${cluster.last_seen}`} className="flex items-start justify-between gap-2 border-b border-[#2d3038] last:border-0 pb-2 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#e3e2e7]">{cluster.masked_ip}</p>
                    <p className="text-[10px] text-[#6b7280]">
                      {cluster.servers} server{cluster.servers === 1 ? '' : 's'} · last {timeAgo(cluster.last_seen)}
                    </p>
                  </div>
                  <Badge tone="red">{cluster.votes} votes</Badge>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {loading && !data ? (
        <Spinner label="Loading votes…" className="py-20" />
      ) : data?.votes.length === 0 ? (
        <EmptyState
          icon={ThumbsUp}
          title="No votes in this range"
          description="Try widening the time range or clearing the search."
        />
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[9px] uppercase tracking-widest text-[#6b7280] bg-[#16171b] border-b border-[#2d3038]">
                  <th className="px-3 py-3 font-bold">Server</th>
                  <th className="px-3 py-3 font-bold">Voter</th>
                  <th className="px-3 py-3 font-bold">IP</th>
                  <th className="px-3 py-3 font-bold text-right">When</th>
                  <th className="px-3 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d3038]">
                {data.votes.map((vote) => (
                  <tr key={vote.id} className="hover:bg-[#22242a]/60 transition-colors">
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#f3f4f6]">{vote.server_name || 'deleted server'}</span>
                        {vote.server_deleted_at && <Badge tone="red">deleted</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-[#e3e2e7]">{vote.voter_name || 'unknown'}</p>
                      <p className="text-[10px] text-[#6b7280]">{vote.voter_email || '—'}</p>
                    </td>
                    <td className="px-3 py-3 font-mono text-[#9ca3af]">{vote.masked_ip || '—'}</td>
                    <td className="px-3 py-3 text-right text-[#6b7280]">{formatDateTime(vote.created_at)}</td>
                    <td className="px-3 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedVote(vote)}
                        className="text-[#ff8a85] hover:text-[#ffb3b0]"
                      >
                        <Trash2 size={12} /> Delete
                      </Button>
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

      <div className="mt-4 flex items-start gap-2 text-[10px] text-[#6b7280]">
        <ShieldAlert size={12} className="mt-0.5 shrink-0" />
        <p>
          Visitor IPs are masked in the console. Deleting a vote requires a step-up from the last
          10 minutes and is recorded in the audit log.
        </p>
      </div>

      <DeleteVoteModal
        open={Boolean(selectedVote)}
        onClose={() => setSelectedVote(null)}
        vote={selectedVote}
        onConfirm={remove}
        busy={busy}
      />
    </div>
  );
}
