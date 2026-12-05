'use client';

import { useEffect, useState } from 'react';
import { Copy, Check, ThumbsUp, Activity, Lock } from 'lucide-react';
import { serverAPI } from '@/services/apiService';
import { getServerAddress } from '@/lib/minecraft';
import { useToast } from '@/context/ToastContext';
import { trackServerEvent } from '@/lib/analytics';

/** Records a detail-page view once this client component mounts. */
export function ServerViewTracker({ serverId }) {
  useEffect(() => {
    trackServerEvent(serverId, 'view');
  }, [serverId]);

  return null;
}

export function ServerDetailCopyIp({ server }) {
  const [copied, setCopied] = useState(false);
  const address = getServerAddress(server);

  const handleCopyIp = () => {
    if (server.hide_ip) return;

    const markCopied = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      trackServerEvent(server.id, 'ip_copy');
    };

    try {
      const result = navigator.clipboard?.writeText(address);
      if (result?.then) {
        result.then(markCopied).catch(() => {});
      } else {
        markCopied();
      }
    } catch {
      markCopied();
    }
  };

  return (
    <div className="bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded p-5 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4 md:gap-6">
      <div className="space-y-1 w-full md:w-auto text-center md:text-left min-w-0">
        <p className="text-[10px] font-mono font-bold text-[#9ca3af] uppercase tracking-widest">Server IP & Port</p>
        <div className="mc-verbatim text-lg sm:text-xl md:text-2xl font-bold text-[#3ca44a] tracking-tight break-all">
          {server.hide_ip ? 'HIDDEN IP ADDRESS' : address}
        </div>
      </div>
      
      {server.hide_ip ? (
        <div className="flex items-center gap-2 bg-[#f59e0b]/10 border border-[#f59e0b]/50 text-[#f59e0b] px-4 py-3 rounded font-mono font-bold text-sm w-full md:w-auto justify-center shrink-0">
          <Lock size={16} /> Requires Whitelist
        </div>
      ) : (
        <button
          onClick={handleCopyIp}
          className={`mc-btn ${copied ? '' : 'mc-btn--secondary'} flex items-center gap-2 px-6 py-3.5 md:py-3 rounded font-mono font-bold transition-all w-full md:w-auto justify-center shrink-0 shadow-[0_4px_0_0_#0c0d0e] active:translate-y-[4px] active:shadow-[0_0_0_0_transparent] ${
            copied 
              ? 'bg-[#3ca44a] border border-[#47c458] text-[#00320b] shadow-[0_4px_0_0_#1e5c2b]' 
              : 'bg-[#22242a] border border-[#2d3038] text-[#f3f4f6] hover:border-[#3ca44a] hover:text-[#3ca44a]'
          }`}
        >
          {copied ? <Check size={18} /> : <Copy size={18} />}
          {copied ? 'IP COPIED!' : 'COPY IP'}
        </button>
      )}
    </div>
  );
}

export function ServerDetailVote({ server }) {
  const { showToast } = useToast();
  const [voting, setVoting] = useState(false);
  const [votes, setVotes] = useState(server.votes || 0);

  const handleVote = async () => {
    try {
      setVoting(true);
      await Promise.all([
        serverAPI.voteServer(server.id),
        new Promise((resolve) => setTimeout(resolve, 600))
      ]);
      setVotes((prev) => prev + 1);
      showToast("Vote cast successfully!", "success");
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Failed to submit vote. Please login first.';
      showToast(errorMessage, "error");
    } finally {
      setVoting(false);
    }
  };

  return (
    <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5 md:p-6 flex flex-col gap-5">
      <div className="flex justify-between items-end border-b border-[#2d3038] pb-3">
        <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono">
          Support Server
        </h2>
        <span className="text-xs font-mono text-[#9ca3af]">
          <span className="text-[#f3f4f6] font-bold text-lg mr-1">{votes.toLocaleString()}</span>Votes
        </span>
      </div>
      
      <p className="text-xs text-[#9ca3af] font-sans leading-relaxed">
        Vote once per 24 hours. Votes directly boost the server&apos;s ranking on the multiplayer index.
      </p>

      <button
        onClick={handleVote}
        disabled={voting}
        className="mc-btn w-full cursor-pointer bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-sm py-4 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none"
      >
        {voting ? <Activity size={18} className="animate-spin" /> : <ThumbsUp size={18} strokeWidth={2.5} />}
        {voting ? 'CASTING VOTE...' : 'CAST VOTE (+1)'}
      </button>
    </div>
  );
}
