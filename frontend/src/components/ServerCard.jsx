import { Server } from 'lucide-react';
import { ExternalLink } from "@mynaui/icons-react";
import Link from 'next/link';
import CopyIpButton from './CopyIpButton';
import VoteButton from './VoteButton';

export default function ServerCard({ server, rank }) {
  const edition = (server.edition || 'java').toLowerCase();
  const isOnline = server.status === 'online';

  let rankBorder = 'border-[#2d3038] text-[#9ca3af]';
  if (rank === 1) rankBorder = 'border-[#f59e0b] text-[#f59e0b]'; // Gold
  else if (rank === 2) rankBorder = 'border-[#e5e7eb] text-[#e5e7eb]'; // Silver
  else if (rank === 3) rankBorder = 'border-[#d97706] text-[#d97706]'; // Bronze

  return (
    <div className={`relative group/card bg-[#1b1c20] border shadow-[0_4px_0_0_#0c0d0e] rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-5 transition-colors overflow-hidden ${
      server.is_golden_partner 
        ? 'border-[#f59e0b]/50 hover:border-[#f59e0b]' 
        : 'border-[#2d3038] hover:border-[#3ca44a]/50'
    }`}>

      <ExternalLink className='absolute right-4 top-3 ' size={14} color='#06c9bd' />
      
      <div className="flex items-start gap-4 min-w-0 flex-1">
        
        <div className="flex flex-col items-center gap-2 pt-0.5 shrink-0">
          <div className={`text-[11px] font-mono font-bold px-2 py-1 rounded border ${rankBorder} w-full text-center`}>
            #{rank}
          </div>
          <div className="w-12 h-12 rounded bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] flex items-center justify-center text-[#3ca44a]">
            <Server size={20} />
          </div>
        </div>

        <div className="space-y-2 min-w-0 flex-1">
          
          <div className="flex items-center gap-2.5 flex-wrap">

            <Link href={`/server/${server.id}`} className="focus:outline-none">
              <span className="absolute inset-0 z-0" aria-hidden="true" />
              
              <h3 className="relative z-10 font-bold text-lg text-[#f3f4f6] group-hover/card:text-[#3ca44a] transition-colors font-sans tracking-tight truncate max-w-[200px] sm:max-w-fit">
                {server.name}
              </h3>
            </Link>

            {/* {(edition === 'java' || edition === 'crossplay') && (
              <span className="bg-[#22242a] border border-[#2d3038] text-[#e53935] font-bold text-[9px] px-1.5 py-0.5 rounded uppercase font-mono shadow-[0_2px_0_0_#0c0d0e]">
                Java
              </span>
            )}
            {(edition === 'bedrock' || edition === 'crossplay') && (
              <span className="bg-[#22242a] border border-[#2d3038] text-[#00d2d3] font-bold text-[9px] px-1.5 py-0.5 rounded uppercase font-mono shadow-[0_2px_0_0_#0c0d0e]">
                Bedrock
              </span>
            )} */}

            {server.is_golden_partner && (
              <span className="bg-[#f59e0b]/10 border border-[#f59e0b]/50 text-[#f59e0b] font-black text-[9px] px-2 py-0.5 rounded tracking-widest uppercase font-mono shadow-[0_2px_0_0_#ca8100]">
                ★ Premium
              </span>
            )}

            <div className="flex items-center gap-1.5 bg-[#16171b] border border-[#2d3038] px-2 py-0.5 rounded-full shadow-[inset_0_2px_0_0_rgba(0,0,0,0.4)]">
              <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-[#3ca44a] shadow-[0_0_8px_#3ca44a]' : 'bg-[#e53935]'}`}></span>
              <span className="text-[10px] font-mono font-semibold text-[#9ca3af]">
                {isOnline ? `${(server.players_online || 0).toLocaleString()} Online` : 'Offline'}
              </span>
            </div>
          </div>

          <p className="text-[13px] font-sans text-[#9ca3af] line-clamp-2 max-w-full">
            {server.description || 'No description provided for this server.'}
          </p>

          <div className="flex items-center gap-3 text-xs pt-1 flex-wrap relative z-10">
            <CopyIpButton ipAddress={server.ip_address} port={server.port} hideIp={server.hide_ip} />
          </div>
        </div>
      </div>

      <div className="flex sm:flex-col items-center justify-end border-t border-[#2d3038] sm:border-t-0 pt-3 sm:pt-0 shrink-0 relative z-10">
        <VoteButton serverId={server.id} initialVotes={server.votes || 0} />
      </div>
    </div>
  );
}
