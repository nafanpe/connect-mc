'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { serverAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Copy, Check, ThumbsUp, Server, Activity, Lock, Globe, ShieldAlert, ShieldCheck, Gamepad2, ArrowLeft } from 'lucide-react';
import { Youtube } from "@mynaui/icons-react";
import Link from 'next/link';

export default function ServerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { showToast } = useToast();
  
  const [server, setServer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadServer();
  }, [params.id]);

  const loadServer = async () => {
    try {
      setLoading(true);
      const res = await serverAPI.getById(params.id);
      setServer(res.data.server);
    } catch (err) {
      console.error('Failed to load server:', err);
      showToast("Server not found or failed to load.", "error");
      router.push('/');
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async () => {
    try {
      setVoting(true);
      await Promise.all([
        serverAPI.voteServer(server.id),
        new Promise((resolve) => setTimeout(resolve, 600))
      ]);
      setServer((prev) => ({ ...prev, votes: (prev.votes || 0) + 1 }));
      showToast("Vote cast successfully!", "success");
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Failed to submit vote. Please login first.';
      showToast(errorMessage, "error");
    } finally {
      setVoting(false);
    }
  };

  const handleCopyIp = () => {
    if (server.hide_ip) return;
    const fullAddress = server.ip_address.includes(':') 
      ? server.ip_address 
      : (server.port && server.port !== 25565 ? `${server.ip_address}:${server.port}` : server.ip_address);
    navigator.clipboard.writeText(fullAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#121316] flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-[#9ca3af] font-mono text-sm gap-3">
          <Activity className="animate-spin text-[#3ca44a]" size={24} /> Loading Data Node...
        </div>
      </div>
    );
  }

  if (!server) return null;

  const isOnline = server.status === 'online';
  const edition = (server.edition || 'java').toLowerCase();

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 py-8 md:py-10 w-full flex-1">
        {/* Breadcrumb Navigation */}
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-mono text-[#9ca3af] hover:text-[#f3f4f6] mb-6 md:mb-8 transition-colors group">
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> Back to Directory
        </Link>

        {/* Hero Section */}
        <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-6 md:p-8 mb-8 flex flex-col xl:flex-row gap-6 md:gap-8 justify-between xl:items-center">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-5 md:gap-6 w-full xl:w-auto">
            <div className="w-16 h-16 md:w-20 md:h-20 lg:w-24 lg:h-24 rounded bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] flex items-center justify-center text-[#3ca44a] shrink-0">
              <Server size={36} className="md:w-10 md:h-10" />
            </div>
            
            <div className="space-y-3 w-full">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
                <h1 className="text-2xl md:text-3xl lg:text-4xl font-black tracking-tight text-[#f3f4f6] font-sans break-words">
                  {server.name}
                </h1>
                <div className="flex items-center gap-2 shrink-0">
                  <div className={`flex items-center gap-1.5 bg-[#16171b] border border-[#2d3038] px-3 py-1 rounded-full shadow-[inset_0_2px_0_0_rgba(0,0,0,0.4)]`}>
                    <span className={`h-2.5 w-2.5 rounded-full ${isOnline ? 'bg-[#3ca44a] shadow-[0_0_8px_#3ca44a] animate-pulse' : 'bg-[#e53935]'}`}></span>
                    <span className="text-xs font-mono font-bold text-[#f3f4f6]">
                      {isOnline ? `${(server.players_online || 0).toLocaleString()} Online` : 'Offline'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                {(edition === 'java' || edition === 'crossplay') && (
                  <span className="bg-[#22242a] border border-[#2d3038] text-[#e53935] font-bold text-[10px] px-2 py-1 rounded uppercase font-mono shadow-[0_2px_0_0_#0c0d0e]">
                    Java Edition
                  </span>
                )}
                {(edition === 'bedrock' || edition === 'crossplay') && (
                  <span className="bg-[#22242a] border border-[#2d3038] text-[#00d2d3] font-bold text-[10px] px-2 py-1 rounded uppercase font-mono shadow-[0_2px_0_0_#0c0d0e]">
                    Bedrock Edition
                  </span>
                )}
                {server.is_golden_partner && (
                  <span className="bg-[#f59e0b]/10 border border-[#f59e0b]/50 text-[#f59e0b] font-black text-[10px] px-2 py-1 rounded tracking-widest uppercase font-mono shadow-[0_2px_0_0_#ca8100]">
                    ★ Premium Partner
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Social Links Row */}
          <div className="flex flex-wrap gap-3 w-full xl:w-auto xl:justify-end shrink-0 pt-2 xl:pt-0 border-t border-[#2d3038] xl:border-0 mt-2 xl:mt-0">
            {server.website_link && (
              <a href={server.website_link} target="_blank" rel="noreferrer" className="flex-1 justify-center sm:flex-none flex items-center gap-2 text-[#9ca3af] hover:text-[#f3f4f6] bg-[#22242a] border border-[#2d3038] hover:border-[#9ca3af] px-4 py-2.5 md:py-2 rounded font-mono text-xs font-bold transition-all shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none">
                <Globe size={16} className="shrink-0" /> Website
              </a>
            )}
            {server.discord_link && (
              <a href={server.discord_link} target="_blank" rel="noreferrer" className="flex-1 justify-center sm:flex-none flex items-center gap-2 text-[#5865F2] hover:text-[#fff] bg-[#22242a] border border-[#2d3038] hover:border-[#5865F2] hover:bg-[#5865F2]/10 px-4 py-2.5 md:py-2 rounded font-mono text-xs font-bold transition-all shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none">
                <span className="w-4 h-4 bg-current opacity-90 shrink-0" style={{ WebkitMaskImage: "url('/discord-logo.svg')", WebkitMaskSize: "contain", WebkitMaskRepeat: "no-repeat", WebkitMaskPosition: "center", maskImage: "url('/discord-logo.svg')", maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" }} /> 
                Discord
              </a>
            )}
            {server.youtube_link && (
              <a href={server.youtube_link} target="_blank" rel="noreferrer" className="flex-1 justify-center sm:flex-none flex items-center gap-2 text-[#e53935] hover:text-[#fff] bg-[#22242a] border border-[#2d3038] hover:border-[#e53935] hover:bg-[#e53935]/10 px-4 py-2.5 md:py-2 rounded font-mono text-xs font-bold transition-all shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none">
                <Youtube size={18} className="shrink-0" /> YouTube
              </a>
            )}
          </div>
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
          
          {/* Main Info Column (Left) */}
          <div className="lg:col-span-8 space-y-6 md:space-y-8">
            
            {/* IP Copy Block */}
            <div className="bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded p-5 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4 md:gap-6">
              <div className="space-y-1 w-full md:w-auto text-center md:text-left min-w-0">
                <p className="text-[10px] font-mono font-bold text-[#9ca3af] uppercase tracking-widest">Server IP & Port</p>
                <div className="font-mono text-lg sm:text-xl md:text-2xl font-bold text-[#3ca44a] tracking-tight break-all">
                  {server.hide_ip ? 'HIDDEN IP ADDRESS' : server.ip_address}
                </div>
              </div>
              
              {server.hide_ip ? (
                <div className="flex items-center gap-2 bg-[#f59e0b]/10 border border-[#f59e0b]/50 text-[#f59e0b] px-4 py-3 rounded font-mono font-bold text-sm w-full md:w-auto justify-center shrink-0">
                  <Lock size={16} /> Requires Whitelist
                </div>
              ) : (
                <button
                  onClick={handleCopyIp}
                  className={`flex items-center gap-2 px-6 py-3.5 md:py-3 rounded font-mono font-bold transition-all w-full md:w-auto justify-center shrink-0 shadow-[0_4px_0_0_#0c0d0e] active:translate-y-[4px] active:shadow-[0_0_0_0_transparent] ${
                    copied 
                      ? 'bg-[#3ca44a] border border-[#47c458] text-[#00320b] shadow-[0_4px_0_0_#1e5c2b]' 
                      : 'bg-[#22242a] border border-[#2d3038] text-[#f3f4f6] hover:border-[#3ca44a] hover:text-[#3ca44a]'
                  }`}
                >
                  {copied ? <Check size={18} /> : <Copy size={18} />}
                  {copied ? 'IP COPIED!' : 'COPY IP'}
                </button>
              )}
            </div>

            {/* Server Description */}
            <div className="bg-[#1b1c20] border border-[#2d3038] rounded p-5 md:p-6 shadow-[0_4px_0_0_#0c0d0e]">
              <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono border-b border-[#2d3038] pb-3 mb-4 flex items-center gap-2">
                <span className="w-2 h-6 bg-[#00d2d3] inline-block rounded-sm"></span>
                About Server
              </h2>
              <p className="text-[14px] md:text-[15px] leading-relaxed text-[#9ca3af] font-sans whitespace-pre-wrap">
                {server.description || 'No description provided by the server administrator.'}
              </p>
            </div>
            
            {/* Gamemodes */}
            {server.gamemodes && server.gamemodes.length > 0 && (
              <div className="bg-[#1b1c20] border border-[#2d3038] rounded p-5 md:p-6 shadow-[0_4px_0_0_#0c0d0e]">
                <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono border-b border-[#2d3038] pb-3 mb-4 flex items-center gap-2">
                  <Gamepad2 size={18} className="text-[#f59e0b]" /> Active Gamemodes
                </h2>
                <div className="flex flex-wrap gap-2 md:gap-2.5">
                  {server.gamemodes.map((mode, index) => (
                    <span key={index} className="bg-[#22242a] border border-[#2d3038] text-[#e3e2e7] font-mono text-[11px] md:text-xs px-3 py-1.5 rounded capitalize shadow-[0_2px_0_0_#0c0d0e]">
                      {mode}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Voting & Metadata Column (Right) */}
          <div className="lg:col-span-4 space-y-6 md:space-y-8">
            
            {/* Voting Block */}
            <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5 md:p-6 flex flex-col gap-5">
              <div className="flex justify-between items-end border-b border-[#2d3038] pb-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono">
                  Support Server
                </h2>
                <span className="text-xs font-mono text-[#9ca3af]">
                  <span className="text-[#f3f4f6] font-bold text-lg mr-1">{(server.votes || 0).toLocaleString()}</span>Votes
                </span>
              </div>
              
              <p className="text-xs text-[#9ca3af] font-sans leading-relaxed">
                Vote once per 24 hours. Votes directly boost the server's ranking on the multiplayer index.
              </p>

              <button
                onClick={handleVote}
                disabled={voting}
                className="w-full cursor-pointer bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-sm py-4 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none"
              >
                {voting ? <Activity size={18} className="animate-spin" /> : <ThumbsUp size={18} strokeWidth={2.5} />}
                {voting ? 'CASTING VOTE...' : 'CAST VOTE (+1)'}
              </button>
            </div>

            {/* Technical Parameters */}
            <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5 md:p-6">
              <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono border-b border-[#2d3038] pb-3 mb-4">
                Configuration
              </h2>
              
              <ul className="space-y-3.5 font-mono text-[11px] md:text-xs">
                <li className="flex justify-between items-center bg-[#16171b] p-3 rounded border border-[#2d3038] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.4)]">
                  <span className="text-[#9ca3af]">Authentication</span>
                  {server.cracked ? (
                    <span className="text-[#e53935] font-bold flex items-center gap-1.5"><ShieldAlert size={14}/> Cracked</span>
                  ) : (
                    <span className="text-[#3ca44a] font-bold flex items-center gap-1.5"><ShieldCheck size={14}/> Premium Only</span>
                  )}
                </li>
                
                <li className="flex justify-between items-center bg-[#16171b] p-3 rounded border border-[#2d3038] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.4)]">
                  <span className="text-[#9ca3af]">Access</span>
                  {server.whitelist ? (
                    <span className="text-[#f59e0b] font-bold flex items-center gap-1.5"><Lock size={14}/> Whitelisted</span>
                  ) : (
                    <span className="text-[#3ca44a] font-bold flex items-center gap-1.5"><Globe size={14}/> Public Open</span>
                  )}
                </li>
              </ul>
            </div>

          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}