'use client';

import { useState } from 'react';
import { Activity, ThumbsUp } from 'lucide-react';
import { serverAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';

export default function VoteButton({ serverId, initialVotes }) {
  const { showToast } = useToast();
  const [voting, setVoting] = useState(false);
  const [votes, setVotes] = useState(initialVotes || 0);

  const handleVote = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    try {
      setVoting(true);
      await Promise.all([
        serverAPI.voteServer(serverId),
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
    <button
      onClick={handleVote}
      disabled={voting}
      className="mc-btn relative z-10 w-full sm:w-auto cursor-pointer bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-xs px-5 py-3 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono font-minecraft shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap"
    >
      {voting ? (
        <Activity size={16} className="animate-spin shrink-0" />
      ) : (
        <ThumbsUp size={16} strokeWidth={2.5} className="shrink-0" />
      )}
      <span>
        {voting ? 'VOTING...' : `VOTE (${votes.toLocaleString()})`}
      </span>
    </button>
  );
}
