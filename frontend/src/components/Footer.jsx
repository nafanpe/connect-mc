import { Pickaxe } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-[#2d3038] bg-[#0d0e12] py-8 px-6 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <Pickaxe size={16} className="text-[#3ca44a]" />
          <span className="font-black text-[#9ca3af] tracking-wider uppercase font-mono text-xs">
            Connect<span className="text-[#3ca44a]">MC</span>
          </span>
        </div>
        <div className="text-[#9ca3af] font-mono text-[10px] uppercase tracking-wider">
          Built by FLAMESYTMC.
        </div>
      </div>
    </footer>
  );
}