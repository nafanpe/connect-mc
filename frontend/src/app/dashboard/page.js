'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { 
  Server, PlusSquare, Globe, BookOpen, LogOut, 
  Pencil, Trash2, Copy, MessageSquare, Pickaxe, Activity
} from 'lucide-react';
import { serverAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';

export default function Dashboard() {
  const router = useRouter();
  const { showToast } = useToast();
  
  const [myServers, setMyServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    const token = Cookies.get('token');
    if (!token) {
      router.push('/login');
      return;
    }

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      setUserName(payload.name || payload.email?.split('@')[0] || 'Player');
    } catch (e) {
      setUserName('Player');
    }

    loadMyServers();
  }, [router]);

  const loadMyServers = async () => {
    try {
      setLoading(true);
      const res = await serverAPI.getMe();
      // Backend returns { server: [...] } based on your express route
      setMyServers(res.data.server || []);
    } catch (err) {
      showToast("Failed to load your servers.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete ${name}? This action cannot be undone.`)) return;
    
    try {
      await serverAPI.deleteServer(id);
      setMyServers(prev => prev.filter(s => s.id !== id));
      showToast("Server deleted successfully.", "success");
    } catch (err) {
      showToast("Failed to delete server.", "error");
    }
  };

  const handleLogout = () => {
    Cookies.remove('token');
    window.location.href = '/';
  };

  const handleCopyIp = (id, ip, port) => {
    const fullAddress = port && port !== 25565 ? `${ip}:${port}` : ip;
    navigator.clipboard.writeText(fullAddress);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Calculate stats [source: 20]
  const totalVotes = myServers.reduce((sum, server) => sum + (server.votes || 0), 0);
  const activeServersCount = myServers.length;

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col md:flex-row selection:bg-[#3ca44a] selection:text-[#00320b] font-sans">
      
      {/* Sidebar [source: 20] */}
      <aside className="w-full md:w-64 bg-[#0d0e12] border-r border-[#2d3038] flex flex-col shrink-0">
        <div className="p-6 border-b border-[#2d3038]">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded bg-[#3ca44a] border border-[#47c458] shadow-[0_2px_0_0_#1e5c2b] flex items-center justify-center text-[#00320b] transition-all">
              <Pickaxe size={18} strokeWidth={2.5} />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-sm tracking-wider uppercase text-[#f3f4f6] font-mono leading-tight">
                Connect<span className="text-[#3ca44a]">MC</span>
              </span>
              <span className="text-[9px] text-[#3ca44a] font-mono uppercase tracking-widest font-bold">Dashboard</span>
            </div>
          </Link>
        </div>

        <nav className="p-4 flex-1 space-y-1.5">
          <Link href="/dashboard" className="flex items-center gap-3 px-4 py-3 bg-[#1b1c20] text-[#3ca44a] border border-[#2d3038] rounded-md shadow-[inset_4px_0_0_0_#3ca44a] font-bold text-xs uppercase tracking-wider font-mono">
            <Server size={16} /> My Servers
          </Link>
          <Link href="/add" className="flex items-center gap-3 px-4 py-3 text-[#9ca3af] hover:text-[#f3f4f6] hover:bg-[#1b1c20] rounded-md transition-colors font-bold text-xs uppercase tracking-wider font-mono">
            <PlusSquare size={16} /> Add New Server
          </Link>
          <Link href="/" className="flex items-center gap-3 px-4 py-3 text-[#9ca3af] hover:text-[#f3f4f6] hover:bg-[#1b1c20] rounded-md transition-colors font-bold text-xs uppercase tracking-wider font-mono">
            <Globe size={16} /> Servers Listing
          </Link>
        </nav>

        {/* User Profile Bottom [source: 20] */}
        <div className="p-4 bg-[#1b1c20] border-t border-[#2d3038] m-4 rounded shadow-[0_4px_0_0_#0c0d0e]">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded bg-[#3ca44a] border border-[#47c458] flex items-center justify-center text-[#00320b] font-black uppercase text-sm">
              {userName.charAt(0)}
            </div>
            <div className="flex flex-col truncate">
              <span className="font-bold text-sm text-[#f3f4f6] truncate">{userName}</span>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="mc-btn mc-btn--secondary w-full flex items-center justify-center gap-2 bg-[#22242a] hover:bg-[#2d3038] border border-[#2d3038] text-[#9ca3af] hover:text-[#e53935] py-2 rounded text-[10px] font-black uppercase tracking-widest font-mono transition-colors shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none"
          >
            <LogOut size={12} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto">
        
        {/* Header [source: 20] */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10 border-b border-[#2d3038] pb-6">
          <div className="flex items-center gap-4">
            <div className="hidden md:flex w-14 h-14 rounded bg-[#1b1c20] border border-[#2d3038] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] items-center justify-center text-[#3ca44a]">
              <Server size={28} />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-[#f3f4f6] tracking-tight">
                Welcome back, {userName}
              </h1>
              <p className="text-[#9ca3af] text-sm mt-1">
                Manage your listed servers, edit configurations, and track player votes.
              </p>
            </div>
          </div>
          
          <Link
            href="/add"
            className="mc-btn bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-xs px-5 py-3 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all whitespace-nowrap"
          >
            <PlusSquare size={16} /> Add New Server
          </Link>
        </div>

        {/* Stats Row [source: 20] */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-[#9ca3af] font-black uppercase tracking-widest font-mono mb-1">Active Servers</p>
              <p className="text-3xl font-black text-[#f3f4f6]">{activeServersCount}</p>
            </div>
            <div className="w-10 h-10 rounded bg-[#22242a] border border-[#2d3038] flex items-center justify-center text-[#3ca44a]">
              <Server size={20} />
            </div>
          </div>
          
          <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-[#9ca3af] font-black uppercase tracking-widest font-mono mb-1">Total Received Votes</p>
              <p className="text-3xl font-black text-[#3ca44a]">{totalVotes.toLocaleString()}</p>
            </div>
            <div className="w-10 h-10 rounded bg-[#22242a] border border-[#2d3038] flex items-center justify-center text-[#f59e0b]">
              <Activity size={20} />
            </div>
          </div>
        </div>

        {/* Server List [source: 20] */}
        <div className="mb-6 flex items-center gap-3">
          <h2 className="text-xl font-black text-[#f3f4f6]">My Listed Servers</h2>
          <span className="text-[10px] bg-[#22242a] border border-[#2d3038] text-[#9ca3af] font-mono px-2 py-0.5 rounded uppercase font-bold">
            {activeServersCount} Servers
          </span>
        </div>

        {loading ? (
          <div className="text-center py-20 bg-[#1b1c20] border border-[#2d3038] border-dashed rounded text-[#9ca3af] font-mono text-sm">
            Loading your servers...
          </div>
        ) : myServers.length === 0 ? (
          <div className="text-center py-20 bg-[#1b1c20] border border-[#2d3038] border-dashed rounded text-[#9ca3af] font-mono text-sm">
            You haven't listed any servers yet. Click "Add New Server" to begin.
          </div>
        ) : (
          <div className="space-y-4">
            {myServers.map(server => {
              const edition = (server.edition || 'java').toLowerCase();
              return (
                <div key={server.id} className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6 transition-all hover:border-[#3ca44a]/30">
                  
                  {/* Left: Info [source: 20] */}
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 shrink-0 rounded bg-[#16171b] border border-[#2d3038] flex items-center justify-center text-[#3ca44a] font-black text-2xl uppercase shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)]">
                      {server.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-bold text-lg text-[#f3f4f6]">{server.name}</h3>
                        {(edition === 'java' || edition === 'crossplay') && (
                          <span className="bg-[#22242a] border border-[#2d3038] text-[#e53935] font-bold text-[9px] px-1.5 py-0.5 rounded uppercase font-mono">
                            Java
                          </span>
                        )}
                        {(edition === 'bedrock' || edition === 'crossplay') && (
                          <span className="bg-[#22242a] border border-[#2d3038] text-[#00d2d3] font-bold text-[9px] px-1.5 py-0.5 rounded uppercase font-mono">
                            Bedrock
                          </span>
                        )}
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <button
                          onClick={() => handleCopyIp(server.id, server.ip_address, server.port)}
                          className="mc-btn mc-btn--secondary mc-verbatim flex items-center gap-1.5 bg-[#16171b] border border-[#2d3038] text-[#9ca3af] hover:text-[#f3f4f6] px-2 py-1 rounded transition-colors"
                        >
                          <Copy size={12} />
                          {copiedId === server.id ? 'Copied!' : server.ip_address}
                        </button>
                        
                        {server.discord_link && (
                          <a href={server.discord_link} target="_blank" rel="noreferrer" className="mc-btn mc-btn--discord flex items-center gap-1.5 bg-[#5865F2]/10 border border-[#5865F2]/30 text-[#5865F2] hover:bg-[#5865F2]/20 px-2 py-1 rounded font-mono transition-colors">
                            <MessageSquare size={12} /> Discord
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions & Votes [source: 20] */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 lg:gap-8 border-t border-[#2d3038] lg:border-t-0 pt-4 lg:pt-0">
                    
                    <div className="flex flex-col items-start sm:items-end">
                      <span className="text-[9px] text-[#9ca3af] font-black uppercase tracking-widest font-mono">Current Votes</span>
                      <span className="text-2xl font-black text-[#3ca44a]">{server.votes || 0}</span>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <Link
                        href={`/add?edit=${server.id}`} // Or a dedicated /edit route
                        className="mc-btn mc-btn--secondary flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#22242a] hover:bg-[#2d3038] border border-[#2d3038] text-[#f3f4f6] font-bold text-xs px-4 py-2.5 rounded uppercase tracking-wider font-mono shadow-[0_3px_0_0_#0c0d0e] active:translate-y-[3px] active:shadow-none transition-all"
                      >
                        <Pencil size={14} /> Edit
                      </Link>
                      
                      <button
                        onClick={() => handleDelete(server.id, server.name)}
                        className="mc-btn mc-btn--danger flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#e53935] hover:bg-[#ff5252] border border-[#b71c1c] text-[#ffffff] font-bold text-xs px-4 py-2.5 rounded uppercase tracking-wider font-mono shadow-[0_3px_0_0_#93000a] active:translate-y-[3px] active:shadow-none transition-all"
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}