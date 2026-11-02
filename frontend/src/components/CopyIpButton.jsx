'use client';

import { useState } from 'react';
import { Copy, Check, Lock } from 'lucide-react';
import { trackServerEvent } from '@/lib/analytics';

export default function CopyIpButton({ serverId, ipAddress, port, hideIp }) {
  const [copied, setCopied] = useState(false);

  const handleCopyIp = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const fullAddress = ipAddress.includes(':') 
      ? ipAddress 
      : (port && port !== 25565 ? `${ipAddress}:${port}` : ipAddress);

    const markCopied = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      trackServerEvent(serverId, 'ip_copy');
    };

    try {
      const result = navigator.clipboard?.writeText(fullAddress);
      if (result?.then) {
        result.then(markCopied).catch(() => {});
      } else {
        markCopied();
      }
    } catch {
      markCopied();
    }
  };

  if (hideIp) {
    return (
      <div className="flex items-center gap-2 bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] text-[#f59e0b] px-3 py-1.5 rounded font-mono max-w-full overflow-hidden whitespace-nowrap">
        <Lock size={14} className="shrink-0" />
        <span className="font-bold truncate text-[10px] tracking-widest mt-px">IP HIDDEN - GET WHITELIST</span>
      </div>
    );
  }

  return (
    <button
      onClick={handleCopyIp}
      className={`mc-btn mc-verbatim ${copied ? '' : 'mc-btn--secondary'} relative z-10 flex items-center gap-2 bg-[#16171b] border ${copied ? 'border-[#3ca44a] text-[#3ca44a]' : 'border-[#2d3038] text-[#9ca3af] hover:border-[#3ca44a] hover:text-[#f3f4f6]'} px-3 py-1.5 rounded transition-all group max-w-full overflow-hidden whitespace-nowrap`}
      title="Click to copy IP"
    >
      {copied ? <Check size={14} /> : <Copy size={14} className="opacity-70 group-hover:opacity-100 shrink-0" />}
      <span className="font-extrabold truncate">{ipAddress}</span>
    </button>
  );
}
