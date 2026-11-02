'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ScrollText, Search, RefreshCw, AlertTriangle, ChevronDown, ChevronUp,
  ShieldCheck, Fingerprint, Monitor,
} from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import {
  Badge, Button, EmptyState, Pagination, Panel, SectionHeader, Select,
  Spinner, TextInput, formatDateTime, humanizeAction, timeAgo,
} from '../components';

const TARGET_TYPES = ['server', 'user', 'vote', 'admin_session', 'broadcast'];

function actionTone(action) {
  const value = String(action || '');
  if (value.includes('failed') || value.includes('locked')) return 'red';
  if (value.includes('deleted') || value.includes('revoked') || value.includes('suspended')) return 'amber';
  if (value.includes('restored') || value.includes('enabled') || value.includes('verified')) return 'green';
  if (value.includes('step_up') || value.includes('login') || value.includes('logout')) return 'blue';
  return 'gray';
}

function EntryDetails({ entry }) {
  return (
    <div className="mt-2 grid grid-cols-1 lg:grid-cols-2 gap-2">
      <div className="bg-[#16171b] border border-[#2d3038] rounded p-2.5">
        <p className="text-[9px] uppercase tracking-widest text-[#6b7280] mb-1">Before</p>
        <pre className="text-[10px] text-[#9ca3af] whitespace-pre-wrap break-all max-h-48 overflow-y-auto">
          {entry.before ? JSON.stringify(entry.before, null, 2) : '—'}
        </pre>
      </div>
      <div className="bg-[#16171b] border border-[#2d3038] rounded p-2.5">
        <p className="text-[9px] uppercase tracking-widest text-[#6b7280] mb-1">After</p>
        <pre className="text-[10px] text-[#9ca3af] whitespace-pre-wrap break-all max-h-48 overflow-y-auto">
          {entry.after ? JSON.stringify(entry.after, null, 2) : '—'}
        </pre>
      </div>
      <div className="lg:col-span-2 flex flex-wrap items-center gap-3 text-[10px] text-[#6b7280]">
        {entry.target_id && (
          <span className="inline-flex items-center gap-1">
            <Fingerprint size={11} /> Target {entry.target_type || 'unknown'} · <code className="font-mono">{entry.target_id}</code>
          </span>
        )}
        {entry.ip_hash && (
          <span className="inline-flex items-center gap-1">
            <ShieldCheck size={11} /> IP hash <code className="font-mono">{entry.ip_hash}</code>
          </span>
        )}
        {entry.user_agent && (
          <span className="inline-flex items-center gap-1 min-w-0">
            <Monitor size={11} className="shrink-0" />
            <span className="truncate">{entry.user_agent}</span>
          </span>
        )}
      </div>
    </div>
  );
}

export default function AuditSection({ adminToken, handleAuthError }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [action, setAction] = useState('');
  const [debouncedAction, setDebouncedAction] = useState('');
  const [targetType, setTargetType] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q.trim());
      setDebouncedAction(action.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [q, action]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminAPI.audit({
        q: debouncedQ,
        action: debouncedAction,
        target_type: targetType,
        page,
        limit: 40,
      }, adminToken);
      setData(result);
    } catch (err) {
      if (!handleAuthError(err)) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminToken, debouncedQ, debouncedAction, targetType, page, handleAuthError]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <SectionHeader
        title="Audit log"
        description="Append-only record of admin sign-ins, step-ups, edits, deletions, and security events."
        actions={(
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 mb-4">
        <div className="relative xl:col-span-2">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
          <TextInput
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Search action or target id…"
            className="pl-9"
          />
        </div>
        <TextInput
          value={action}
          onChange={(event) => setAction(event.target.value)}
          placeholder="Exact action (server_updated)"
          className="font-mono"
        />
        <Select
          value={targetType}
          onChange={(event) => { setTargetType(event.target.value); setPage(1); }}
        >
          <option value="">Any target</option>
          {TARGET_TYPES.map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </Select>
      </div>

      {error && <p className="text-xs text-[#ff8a85] bg-[#e53935]/10 border border-[#e53935]/30 rounded px-3 py-2 mb-3">{error}</p>}

      {loading && !data ? (
        <Spinner label="Loading audit log…" className="py-20" />
      ) : data?.entries.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No audit entries match"
          description="Clear the filters to see every recorded admin action."
        />
      ) : (
        <Panel className="overflow-hidden">
          <div className="divide-y divide-[#2d3038]">
            {data.entries.map((entry) => {
              const open = expanded === entry.id;
              const hasDetail = entry.before || entry.after || entry.target_id || entry.ip_hash || entry.user_agent;

              return (
                <div key={entry.id} className="px-4 py-3 hover:bg-[#22242a]/40 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={actionTone(entry.action)}>{humanizeAction(entry.action)}</Badge>
                        {entry.target_type && <span className="text-[10px] text-[#6b7280]">on {entry.target_type}</span>}
                      </div>
                      <p className="text-[11px] text-[#9ca3af] mt-1">
                        {entry.admin_name || 'system'}
                        {entry.admin_email ? <span className="text-[#6b7280]"> · {entry.admin_email}</span> : null}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[10px] text-[#6b7280]" title={formatDateTime(entry.created_at)}>
                        {timeAgo(entry.created_at)}
                      </span>
                      {hasDetail && (
                        <button
                          type="button"
                          onClick={() => setExpanded(open ? null : entry.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#9ca3af] hover:text-[#f3f4f6] transition-colors"
                          aria-expanded={open}
                        >
                          {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          {open ? 'Hide' : 'Details'}
                        </button>
                      )}
                    </div>
                  </div>
                  {open && <EntryDetails entry={entry} />}
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      <div className="px-1">
        <Pagination page={data?.page || 1} totalPages={data?.total_pages || 1} total={data?.total} onPage={setPage} />
      </div>

      <div className="mt-4 flex items-start gap-2 text-[10px] text-[#6b7280]">
        <AlertTriangle size={12} className="mt-0.5 shrink-0" />
        <p>
          Entries are never edited or removed from this console. IP addresses are stored as HMAC
          hashes, so individual visitors cannot be recovered from this log.
        </p>
      </div>
    </div>
  );
}
