import Link from 'next/link';
import { Pickaxe } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-[#2d3038] bg-[#0d0e12] py-10 px-6 mt-auto">
      <div className="max-w-7xl mx-auto">

        {/* Top Row: Branding + Nav Links */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-6 mb-6">
          
          {/* Left: Branding */}
          <div className="flex items-center gap-2">
            <Pickaxe size={16} className="text-[#3ca44a]" />
            <span className="font-black text-[#9ca3af] tracking-wider uppercase font-mono text-xs">
              Connect<span className="text-[#3ca44a]">MC</span>
            </span>
          </div>

          {/* Center: SEO-friendly navigation links */}
          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[10px] font-mono uppercase tracking-wider">
            <Link href="/" className="text-[#9ca3af] hover:text-[#f3f4f6] transition-colors">
              Minecraft Server List
            </Link>
            <Link href="/add" className="text-[#9ca3af] hover:text-[#f3f4f6] transition-colors">
              Add Your Server
            </Link>
            <Link href="/login" className="text-[#9ca3af] hover:text-[#f3f4f6] transition-colors">
              Login
            </Link>
          </nav>

          {/* Right: Social + Credits */}
          <div className="flex items-center gap-6">
            <a 
              href="https://discord.gg/gQ4pgy33GC" 
              target="_blank" 
              rel="noreferrer"
              className="flex items-center gap-2 opacity-70 hover:opacity-100 transition-opacity"
              title="Join the ConnectMC Discord community"
            >
              <img 
                src="/discord-logo.svg" 
                alt="ConnectMC Discord" 
                className="w-5 h-5 invert" 
              />
            </a>
            <div className="text-[#9ca3af] font-mono text-[10px] uppercase tracking-wider">
              Built by FLAMESYTMC.
            </div>
          </div>

        </div>

        {/* Bottom: SEO content — visible but unobtrusive */}
        <div className="border-t border-[#2d3038] pt-5 text-center">
          <p className="text-[10px] text-[#9ca3af]/50 font-mono leading-relaxed max-w-3xl mx-auto">
            Connect MC is Kerala&apos;s community-driven Minecraft server list. 
            Discover Java, Bedrock (MCPE), and crossplay servers from India. 
            Browse survival, lifesteal, bedwars, anarchy, skyblock, and SMP servers. 
            Free to list, free to vote. 
            © {new Date().getFullYear()} connectmc.in
          </p>
        </div>

      </div>
    </footer>
  );
}
}