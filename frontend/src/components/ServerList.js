'use client';

import { useState, useEffect, useCallback } from 'react';
import ServerCard from '@/components/ServerCard';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const PAGE_SIZE = 8;

export default function ServerList({ initialServers, initialTotal, initialTotalPages }) {
  const [servers, setServers]         = useState(initialServers);
  const [page, setPage]               = useState(1);
  const [totalPages, setTotalPages]   = useState(initialTotalPages);
  const [total, setTotal]             = useState(initialTotal);
  const [loading, setLoading]         = useState(false);

  const fetchPage = useCallback(async (p) => {
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/servers?page=${p}&limit=${PAGE_SIZE}`);
      const data = await res.json();
      setServers(data.servers || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setPage(p);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to fetch page:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh every 60s to keep player counts live
  useEffect(() => {
    const interval = setInterval(() => fetchPage(page), 60_000);
    return () => clearInterval(interval);
  }, [page, fetchPage]);

  const rankOffset = (page - 1) * PAGE_SIZE;

  return (
    <div className="font-original">
      {/* Server count badge */}
      <div className="flex justify-between items-center mb-6 pb-3 border-b border-[#2d3038]">
        <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono flex items-center gap-2">
          <span className="w-2 h-6 bg-[#3ca44a] inline-block rounded-sm"></span>
          Top Ranked Servers
        </h2>
        <span className="text-xs text-[#9ca3af] font-mono bg-[#16171b] px-2 py-1 rounded border border-[#2d3038]">
          Sorted by Votes
        </span>
      </div>

      {servers.length === 0 ? (
        <div className="text-center py-16 bg-[#1b1c20] border border-[#2d3038] border-dashed rounded text-[#9ca3af] text-sm font-mono">
          No Minecraft servers listed yet. Be the first to add one!
        </div>
      ) : (
        <>
          <div className={`space-y-4 transition-opacity duration-200 ${loading ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
            {servers.map((server, index) => (
              <ServerCard
                key={server.id}
                server={server}
                rank={rankOffset + index + 1}
              />
            ))}
          </div>

          {/* Pagination controls */}
          {totalPages > 1 && (
            <div className="flex flex-col items-center gap-3 mt-8 pt-4 border-t border-[#2d3038] sm:flex-row sm:justify-between">
              <span className="text-xs text-[#9ca3af] font-mono whitespace-nowrap">
                Page {page} of {totalPages} &nbsp;·&nbsp; {total} servers
              </span>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => fetchPage(page - 1)}
                  disabled={page === 1 || loading}
                  className="mc-btn mc-btn--secondary flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold border border-[#2d3038] bg-[#16171b] text-[#9ca3af] hover:text-[#f3f4f6] hover:border-[#3ca44a] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  <ChevronLeft size={14} /> Prev
                </button>

                {/* Page number pills */}
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                  .reduce((acc, p, idx, arr) => {
                    if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((p, i) =>
                    p === '…' ? (
                      <span key={`ellipsis-${i}`} className="text-[#9ca3af] font-mono text-xs px-1">…</span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => fetchPage(p)}
                        disabled={loading}
                        className={`mc-btn ${p === page ? '' : 'mc-btn--secondary'} w-8 h-8 rounded text-xs font-mono font-bold border transition-all
                          ${p === page
                            ? 'bg-[#3ca44a] border-[#47c458] text-[#00320b] shadow-[0_2px_0_0_#1e5c2b]'
                            : 'bg-[#16171b] border-[#2d3038] text-[#9ca3af] hover:text-[#f3f4f6] hover:border-[#3ca44a]'
                          } disabled:cursor-not-allowed`}
                      >
                        {p}
                      </button>
                    )
                  )
                }

                <button
                  onClick={() => fetchPage(page + 1)}
                  disabled={page === totalPages || loading}
                  className="mc-btn mc-btn--secondary flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold border border-[#2d3038] bg-[#16171b] text-[#9ca3af] hover:text-[#f3f4f6] hover:border-[#3ca44a] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
