import { Server } from 'lucide-react';
import { ExternalLink } from "@mynaui/icons-react";
import CopyIpButton from './CopyIpButton';
import VoteButton from './VoteButton';
import ServerCardLink from './ServerCardLink';
import { cloudinaryImage, LOGO_TRANSFORM, BANNER_TRANSFORM } from '@/lib/cloudinary';

export default function ServerCard({ server, rank }) {
  const isOnline = server.status === 'online';
  const logo = cloudinaryImage(server.logo_url, LOGO_TRANSFORM);
  const banner = cloudinaryImage(server.banner_url, BANNER_TRANSFORM);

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

      <div className="flex items-start gap-4 min-w-0 flex-1">
        
        <div className="flex flex-col items-center gap-2 pt-0.5 shrink-0">
          <div className={`text-[11px] font-mono font-bold px-2 py-1 rounded border ${rankBorder} w-full text-center`}>
            #{rank}
          </div>
          <div className="w-12 h-12 rounded bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] flex items-center justify-center text-[#3ca44a] overflow-hidden">
            {logo ? (
              <img
                src={logo}
                alt={`${server.name} logo`}
                width={48}
                height={48}
                className="w-full h-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <Server size={20} />
            )}
          </div>
        </div>

        <div className="space-y-2 min-w-0 flex-1">
          
          <div className="flex items-center gap-2.5 flex-wrap">

            <ServerCardLink serverId={server.id} className="focus:outline-none">
              <h3 className="relative z-10 font-bold text-lg text-[#f3f4f6] group-hover/card:text-[#3ca44a] transition-colors font-sans tracking-tight truncate max-w-[200px] sm:max-w-fit">
                {server.name}
              </h3>
            </ServerCardLink>

            <ExternalLink
              size={14}
              color="#06c9bd"
              className="shrink-0 opacity-70 group-hover/card:opacity-100 transition-opacity"
              aria-hidden="true"
            />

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

          {banner ? (
            <img
              src={banner}
              alt={`${server.name} banner`}
              width={468}
              height={60}
              className="w-full max-w-[468px] aspect-[468/60] h-auto object-cover rounded border border-[#2d3038]"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <p className="text-[13px] font-sans text-[#9ca3af] line-clamp-2 max-w-full">
              {server.description || 'No description provided for this server.'}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 w-full sm:w-[192px] sm:grid-cols-1 sm:shrink-0 border-t border-[#2d3038] sm:border-t-0 pt-3 sm:pt-0 relative z-10">
        <VoteButton serverId={server.id} initialVotes={server.votes || 0} />
        <CopyIpButton serverId={server.id} ipAddress={server.ip_address} port={server.port} hideIp={server.hide_ip} />
      </div>
    </div>
  );
}
