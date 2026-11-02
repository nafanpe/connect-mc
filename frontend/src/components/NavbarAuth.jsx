'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { User } from 'lucide-react';

export default function NavbarAuth() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userName, setUserName] = useState('');
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const token = Cookies.get('token');
    if (token) {
      setIsLoggedIn(true);
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserName(payload.name || payload.email?.split('@')[0] || 'Player');
        setIsAdmin(
          payload.role === 'admin' &&
          (payload.provider === 'google' || payload.provider === 'discord')
        );
      } catch (e) {
        setUserName('Player');
      }
    }
  }, []);

  const handleLogout = () => {
    Cookies.remove('token');
    setIsLoggedIn(false);
    window.location.reload();
  };

  if (!isClient) {
    return (
      <div className="flex items-center gap-3 pl-4 border-l border-[#2d3038] text-xs min-w-[150px]">
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 pl-4 border-l border-[#2d3038] text-xs">
      <div className={`w-8 h-8 rounded border flex items-center justify-center transition-colors shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] ${
        isLoggedIn 
          ? 'bg-[#3ca44a]/20 border-[#3ca44a]/50 text-[#3ca44a]' 
          : 'bg-[#16171b] border-[#2d3038] text-[#9ca3af]'
      }`}>
        <User size={16} />
      </div>
      
      {isLoggedIn ? (
        <div className="flex flex-col">
          <span className="font-bold text-[#f3f4f6] max-w-[120px] truncate">{userName}</span>
          <span className="text-[10px] text-[#9ca3af] font-mono">
            <Link href="/dashboard" className="text-[#3ca44a] hover:text-[#47c458] transition-colors">Dashboard</Link>
            {isAdmin && (
              <>
                <span className="text-[#2d3038] mx-1">/</span>
                <Link href="/admin" className="text-[#f59e0b] hover:text-[#fbbf24] transition-colors">Admin</Link>
              </>
            )}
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
  );
}
