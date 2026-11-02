import Link from 'next/link';
import { PlusSquare, History } from 'lucide-react';

export default function Sidebar() {
  return (
    <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-20 lg:self-start">
      {/* Tier 1 Card Container */}
      <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5">
        <h3 className="font-mono font-bold uppercase text-sm tracking-wider text-[#f3f4f6] flex items-center gap-2">
          <PlusSquare size={16} className="text-[#3ca44a]" />
          Add Your Server
        </h3>
        <p className="text-sm text-[#9ca3af] mt-2 mb-5 leading-relaxed font-sans">
          List your Minecraft server to gain players and climb the community rankings.
        </p>
        
        {/* Tactile Block Button */}
        <Link
          href="/add"
          className="mc-btn w-full bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-xs uppercase tracking-wider py-3 rounded flex justify-center items-center gap-2 shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all font-mono"
        >
          Submit Server (Free)
        </Link>
      </div>

      {/* Discord Community Card */}
      <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5">
        <h3 className="font-mono font-bold uppercase text-sm tracking-wider text-[#f3f4f6] flex items-center gap-2">
          <span 
            className="w-4 h-4 bg-[#5865F2]"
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
          Join the Community
        </h3>
        <p className="text-sm text-[#9ca3af] mt-2 mb-5 leading-relaxed font-sans">
          Connect with other Kerala server owners, find players, and get instant support.
        </p>
        
        {/* Discord Tactile Block Button */}
        <a
          href="https://discord.gg/gQ4pgy33GC"
          target="_blank"
          rel="noopener noreferrer"
          className="mc-btn mc-btn--discord w-full bg-[#5865F2] hover:bg-[#6d78f2] border border-[#6d78f2] text-white font-black text-xs uppercase tracking-wider py-3 rounded flex justify-center items-center gap-2 shadow-[0_4px_0_0_#3f4bd4] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all font-mono"
        >
          <span 
            className="w-4 h-4 bg-white"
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
          Join Discord
        </a>
      </div>

      {/* <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5">
        <h3 className="font-mono font-bold uppercase text-xs tracking-wider text-[#f3f4f6] flex items-center gap-2 mb-4">
          <History size={14} className="text-[#f59e0b]" />
          AD Center
        </h3>
        <div className="space-y-3">
           <div className="text-sm text-[#9ca3af] font-mono border border-dashed border-[#2d3038] p-4 text-center rounded">
              Your AD here, contact admin...
           </div>
        </div>
      </div> */}
    </aside>
  );
}