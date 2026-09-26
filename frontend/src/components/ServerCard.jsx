'use client';

import { useState } from 'react';
import { Copy, Check, MessageSquare, ThumbsUp, Server, Activity } from 'lucide-react';
import Image from 'next/image';

export default function ServerCard({ server, rank, onVote, isVoting }) {
  const [copied, setCopied] = useState(false);

  const handleCopyIp = () => {
    const fullAddress = server.ip_address.includes(':') 
      ? server.ip_address 
      : (server.port && server.port !== 25565 ? `${server.ip_address}:${server.port}` : server.ip_address);

    navigator.clipboard.writeText(fullAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const edition = (server.edition || 'java').toLowerCase();
  const isOnline = server.status === 'online';

  // Rank styling based on top 3
  let rankBorder = 'border-[#2d3038] text-[#9ca3af]';
  if (rank === 1) rankBorder = 'border-[#f59e0b] text-[#f59e0b]'; // Gold
  else if (rank === 2) rankBorder = 'border-[#e5e7eb] text-[#e5e7eb]'; // Silver
  else if (rank === 3) rankBorder = 'border-[#d97706] text-[#d97706]'; // Bronze

  return (
    <div className={`bg-[#1b1c20] border shadow-[0_4px_0_0_#0c0d0e] rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-5 transition-colors overflow-hidden ${
      server.is_golden_partner 
        ? 'border-[#f59e0b]/50 hover:border-[#f59e0b]' 
        : 'border-[#2d3038] hover:border-[#3ca44a]/50'
    }`}>
      
      {/* Left: Server Info */}
      <div className="flex items-start gap-4 min-w-0">
        
        {/* Rank & Logo Avatar */}
        <div className="flex flex-col items-center gap-2 pt-0.5 min-w-[3rem]">
          <span className={`text-[11px] font-mono font-bold px-1.5 rounded border ${rankBorder}`}>
            #{rank}
          </span>
          <div className="w-12 h-12 rounded bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] flex items-center justify-center text-[#3ca44a]">
            <Server size={20} />
          </div>
        </div>

        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="font-bold text-lg text-[#f3f4f6] font-sans tracking-tight truncate">
              {server.name}
            </h3>

            {/* Tactile Edition Badges */}
            {(edition === 'java' || edition === 'crossplay') && (
              <span className="bg-[#22242a] border border-[#2d3038] text-[#e53935] font-bold text-[9px] px-1.5 py-0.5 rounded uppercase font-mono shadow-[0_2px_0_0_#0c0d0e]">
                Java
              </span>
            )}
            {(edition === 'bedrock' || edition === 'crossplay') && (
              <span className="bg-[#22242a] border border-[#2d3038] text-[#00d2d3] font-bold text-[9px] px-1.5 py-0.5 rounded uppercase font-mono shadow-[0_2px_0_0_#0c0d0e]">
                Bedrock
              </span>
            )}

            {/* Golden Partner Badge */}
            {server.is_golden_partner && (
              <span className="bg-[#f59e0b]/10 border border-[#f59e0b]/50 text-[#f59e0b] font-black text-[9px] px-2 py-0.5 rounded tracking-widest uppercase font-mono shadow-[0_2px_0_0_#ca8100]">
                ★ Golden Partner
              </span>
            )}

            {/* Live Ping Indicator */}
            <div className="flex items-center gap-1.5 bg-[#16171b] border border-[#2d3038] px-2 py-0.5 rounded-full shadow-[inset_0_2px_0_0_rgba(0,0,0,0.4)]">
              <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-[#3ca44a] shadow-[0_0_8px_#3ca44a]' : 'bg-[#e53935]'}`}></span>
              <span className="text-[10px] font-mono font-semibold text-[#9ca3af]">
                {isOnline ? `${server.players_online || 0} Online` : 'Offline'}
              </span>
            </div>
          </div>

          <p className="text-sm text-[#9ca3af] line-clamp-2 max-w-full font-sans">
            {server.description || 'No description provided for this server.'}
          </p>

          <div className="flex items-center gap-3 text-xs pt-1.5 flex-wrap">
            {/* Tier 2 IP Copy Tile */}
            <button
              onClick={handleCopyIp}
              className={`flex items-center gap-2 bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border ${copied ? 'border-[#3ca44a] text-[#3ca44a]' : 'border-[#2d3038] text-[#9ca3af] hover:border-[#3ca44a] hover:text-[#f3f4f6]'} px-2.5 py-1 rounded font-mono transition-all group max-w-full overflow-hidden`}
              title="Click to copy IP"
            >
              {copied ? <Check size={14} /> : <Copy size={14} className="opacity-70 group-hover:opacity-100 shrink-0" />}
              <span className="font-semibold truncate">{server.ip_address}</span>
            </button>

            {server.discord_link && (
              <a
                href={server.discord_link}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-1.5 text-[#5865F2] bg-[#5865F2]/10 border border-[#5865F2]/30 hover:border-[#5865F2] px-2.5 py-1 rounded font-mono font-semibold transition-colors"
              >
                <span 
                  className="w-[14px] h-[14px] bg-current opacity-80 group-hover:opacity-100 transition-opacity"
                  style={{
                    WebkitMaskImage: "url('/discord-logo.svg')",
                    WebkitMaskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    maskImage: "url('/discord-logo.svg')",
                    maskSize: "contain",
                    maskRepeat: "no-repeat",
                    maskPosition: "center"
                  }}
                />
                <span className="text-[10px] uppercase">Discord</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Right: Vote Action Block Button */}
      <div className="flex sm:flex-col items-center justify-end border-t border-[#2d3038] sm:border-t-0 pt-3 sm:pt-0">
        <button
          onClick={() => onVote(server.id)}
          disabled={isVoting}
          className="w-full cursor-pointer sm:w-auto bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-xs px-5 py-3 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none"
        >
          {isVoting ? (
            <Activity size={16} className="animate-spin" />
          ) : (
            <ThumbsUp size={16} strokeWidth={2.5} />
          )}
          <span>
            {isVoting ? 'VOTING...' : `VOTE (${(server.votes || 0).toLocaleString()})`}
          </span>
        </button>
      </div>
    </div>
  );
}