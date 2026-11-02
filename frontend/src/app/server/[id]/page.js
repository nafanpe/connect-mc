import { notFound } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Server, Lock, Globe, ShieldAlert, ShieldCheck, Gamepad2, ArrowLeft } from 'lucide-react';
import { Youtube } from "@mynaui/icons-react";
import Link from 'next/link';
import { ServerDetailCopyIp, ServerDetailVote } from './ServerDetailClient';

async function getServer(id) {
  try {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const res = await fetch(`${backendUrl}/api/servers/${id}`, {
      next: { revalidate: 60 },
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data.server;
  } catch (err) {
    console.error('Failed to load server:', err);
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const server = await getServer(id);
  if (!server) return { title: 'Server Not Found | Connect MC' };

  return {
    title: `${server.name} - Minecraft Server | Connect MC`,
    description: server.description || `Join ${server.name}, a top Minecraft server on Connect MC.`,
  };
}

export default async function ServerDetailPage({ params }) {
  const { id } = await params;
  const server = await getServer(id);

  if (!server) {
    notFound();
  }

  const isOnline = server.status === 'online';
  const edition = (server.edition || 'java').toLowerCase();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "GameServer",
    "name": server.name,
    "description": server.description || `Join ${server.name}, a top Minecraft server.`,
    "url": `https://www.connectmc.in/server/${server.id}`,
    "serverStatus": isOnline ? "Online" : "Offline",
    "playersOnline": server.players_online || 0,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
        <Navbar />

        <main className="max-w-7xl mx-auto px-6 py-8 md:py-10 w-full flex-1">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-mono text-[#9ca3af] hover:text-[#f3f4f6] mb-6 md:mb-8 transition-colors group">
            <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> Back to Directory
          </Link>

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

            <div className="flex flex-wrap gap-3 w-full xl:w-auto xl:justify-end shrink-0 pt-2 xl:pt-0 border-t border-[#2d3038] xl:border-0 mt-2 xl:mt-0">
              {server.website_link && (
                <a href={server.website_link} target="_blank" rel="noreferrer" className="mc-btn mc-btn--secondary flex-1 justify-center sm:flex-none flex items-center gap-2 text-[#9ca3af] hover:text-[#f3f4f6] bg-[#22242a] border border-[#2d3038] hover:border-[#9ca3af] px-4 py-2.5 md:py-2 rounded font-mono text-xs font-bold transition-all shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none">
                  <Globe size={16} className="shrink-0" /> Website
                </a>
              )}
              {server.discord_link && (
                <a href={server.discord_link} target="_blank" rel="noreferrer" className="mc-btn mc-btn--discord flex-1 justify-center sm:flex-none flex items-center gap-2 text-[#5865F2] hover:text-[#fff] bg-[#22242a] border border-[#2d3038] hover:border-[#5865F2] hover:bg-[#5865F2]/10 px-4 py-2.5 md:py-2 rounded font-mono text-xs font-bold transition-all shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none">
                  <span className="w-4 h-4 bg-current opacity-90 shrink-0" style={{ WebkitMaskImage: "url('/discord-logo.svg')", WebkitMaskSize: "contain", WebkitMaskRepeat: "no-repeat", WebkitMaskPosition: "center", maskImage: "url('/discord-logo.svg')", maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" }} /> 
                  Discord
                </a>
              )}
              {server.youtube_link && (
                <a href={server.youtube_link} target="_blank" rel="noreferrer" className="mc-btn mc-btn--danger flex-1 justify-center sm:flex-none flex items-center gap-2 text-[#e53935] hover:text-[#fff] bg-[#22242a] border border-[#2d3038] hover:border-[#e53935] hover:bg-[#e53935]/10 px-4 py-2.5 md:py-2 rounded font-mono text-xs font-bold transition-all shadow-[0_2px_0_0_#0c0d0e] active:translate-y-[2px] active:shadow-none">
                  <Youtube size={18} className="shrink-0" /> YouTube
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
            <div className="lg:col-span-8 space-y-6 md:space-y-8">
              <ServerDetailCopyIp server={server} />

              <div className="bg-[#1b1c20] border border-[#2d3038] rounded p-5 md:p-6 shadow-[0_4px_0_0_#0c0d0e]">
                <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono border-b border-[#2d3038] pb-3 mb-4 flex items-center gap-2">
                  <span className="w-2 h-6 bg-[#00d2d3] inline-block rounded-sm"></span>
                  About Server
                </h2>
                <p className="text-[14px] md:text-[15px] leading-relaxed text-[#9ca3af] font-sans whitespace-pre-wrap">
                  {server.description || 'No description provided by the server administrator.'}
                </p>
              </div>
              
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

            <div className="lg:col-span-4 space-y-6 md:space-y-8">
              <ServerDetailVote server={server} />

              <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5 md:p-6 font-original font-extrabold uppercase">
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
    </>
  );
}
