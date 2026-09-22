'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { Pickaxe, User, PlusSquare } from 'lucide-react';

export default function Navbar() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState('');

  // Check for auth token on component mount
  useEffect(() => {
    const token = Cookies.get('token');
    if (token) {
      setIsLoggedIn(true);
      try {
        // Quickly decode the JWT payload (the middle section) to grab the user's data
        const payload = JSON.parse(atob(token.split('.')[1]));
        // Fallback to 'Player' if you didn't include the name in the JWT payload
        setUserName(payload.name || payload.email?.split('@')[0] || 'Player');
      } catch (e) {
        setUserName('Player');
      }
    }
  }, []);

  const handleLogout = () => {
    Cookies.remove('token');
    setIsLoggedIn(false);
    // Force a hard reload to clear any cached states across the app
    window.location.reload();
  };

  return (
    <header className="border-b border-[#2d3038] bg-[#1b1c20]/95 backdrop-blur sticky top-0 z-40 px-6 py-3.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded bg-[#3ca44a] border border-[#47c458] shadow-[0_2px_0_0_#1e5c2b] flex items-center justify-center text-[#00320b] group-active:translate-y-[2px] group-active:shadow-none transition-all">
              <Pickaxe size={18} strokeWidth={2.5} />
            </div>
            <span className="font-black text-lg tracking-wider uppercase text-[#f3f4f6] font-sans">
              Connect<span className="text-[#3ca44a]">MC</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#9ca3af]">
            <Link href="/" className="text-[#f3f4f6] hover:text-[#47c458] transition-colors">
              Servers
            </Link>
            <Link href="/add" className="hover:text-[#47c458] transition-colors">
              Add Server
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <Link
            href="/add"
            className="hidden sm:flex items-center gap-1.5 bg-[#22242a] hover:bg-[#2d3038] border border-[#2d3038] text-[#f3f4f6] font-bold text-xs px-3.5 py-1.5 rounded uppercase tracking-wider transition-colors font-mono shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none"
          >
            <PlusSquare size={14} />
            <span>Add Server</span>
          </Link>

          <div className="flex items-center gap-3 pl-4 border-l border-[#2d3038] text-xs">
            <div className={`w-8 h-8 rounded border flex items-center justify-center transition-colors shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] ${
              isLoggedIn 
                ? 'bg-[#3ca44a]/20 border-[#3ca44a]/50 text-[#3ca44a]' 
                : 'bg-[#16171b] border-[#2d3038] text-[#9ca3af]'
            }`}>
              <User size={16} />
            </div>
            
            {/* Dynamic Auth Section */}
            {isLoggedIn ? (
              <div className="flex flex-col">
                <span className="font-bold text-[#f3f4f6] max-w-[120px] truncate">{userName}</span>
                <span className="text-[10px] text-[#9ca3af] font-mono">
                  <Link href="/dashboard" className="text-[#3ca44a] hover:text-[#47c458] transition-colors">Dashboard</Link> 
                  <span className="text-[#2d3038] mx-1">/</span> 
                  <button onClick={handleLogout} className="hover:text-[#e53935] transition-colors uppercase">Logout</button>
                </span>
              </div>
            ) : (
              <div className="flex flex-col">
                <span className="font-bold text-[#f3f4f6]">Account</span>
                <span className="text-[10px] text-[#9ca3af] font-mono">
                  <Link href="/login" className="hover:text-[#f3f4f6]">Login</Link> 
                  <span className="text-[#2d3038] mx-1">/</span> 
                  <Link href="/login" className="hover:text-[#f3f4f6]">Register</Link>
                </span>
              </div>
            )}
            
          </div>
        </div>
      </div>
    </header>
  );
}