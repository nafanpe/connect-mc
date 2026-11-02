import { notFound } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Server, Lock, Globe, ShieldAlert, ShieldCheck, Gamepad2, ArrowLeft } from 'lucide-react';
import { Youtube } from "@mynaui/icons-react";
import Link from 'next/link';
import { getEditionLabel, getGamemodes, getServerAddress } from '@/lib/minecraft';
import { ServerDetailCopyIp, ServerDetailVote } from './ServerDetailClient';

const SITE_URL = 'https://www.connectmc.in';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Revalidate server pages every minute so IPs, player counts and status stay fresh.
export const revalidate = 60;

export async function generateStaticParams() {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

  try {
    const res = await fetch(`${backendUrl}/api/servers?page=1&limit=500`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];

    const data = await res.json();
    return (data.servers || []).map((server) => ({ id: String(server.id) }));
  } catch (error) {
    console.error('Failed to prebuild server pages:', error);
    return [];
  }
}

async function getServer(id) {
  // Server IDs are UUIDs. Reject anything else before hitting the API so bad
  // URLs return a clean 404 instead of a backend 500.
  if (!UUID_PATTERN.test(id)) return null;

  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const res = await fetch(`${backendUrl}/api/servers/${id}`, {
    next: { revalidate: 60 },
  });

  // A real 404 should stay a 404. Other failures must not turn into soft 404s
  // for search engines, so let them bubble up as a server error instead.
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to load server: ${res.status}`);

  const data = await res.json();
  return data.server || null;
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const server = await getServer(id);

  if (!server) {
    return {
      title: { absolute: 'Server Not Found | Connect MC' },
      robots: { index: false, follow: false },
    };
  }

  const editionLabel = getEditionLabel(server.edition);
  const address = getServerAddress(server);
  const gamemodes = getGamemodes(server);
  const modeText = gamemodes.length ? ` ${gamemodes.slice(0, 3).join(', ')}` : '';
  const url = `/server/${server.id}`;

  const title = server.hide_ip
    ? { absolute: `${server.name} Minecraft Server (Whitelist Only) | Connect MC` }
    : { absolute: `${server.name} IP Address & Port – ${editionLabel} Minecraft Server | Connect MC` };

  const description = server.hide_ip
    ? `${server.name} is a whitelist-only ${editionLabel} Minecraft server. See details, live player count and how to apply for access on Connect MC.`
    : `${server.name} Minecraft server IP: ${address}. ${editionLabel} server${modeText ? ` with${modeText}` : ''}. Live player count, port and voting on Connect MC.`;

  const keywords = [
    server.name,
    `${server.name} IP`,
    `${server.name} IP address`,
    `${server.name} server IP`,
    `${server.name} port`,
    `${server.name} Minecraft server`,
    ...gamemodes.map((mode) => `${mode} Minecraft server`),
    `${editionLabel} Minecraft server`,
    'Minecraft server IP address',
    'Minecraft server list',
    'Kerala Minecraft server',
    'Indian Minecraft server',
  ];

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: `${server.name} IP Address & Port | Minecraft Server`,
      description,
      url,
      siteName: 'Connect MC',
      locale: 'en_IN',
      type: 'website',
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: `${server.name} Minecraft server IP and details`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${server.name} IP Address & Port`,
      description,
      images: ['/og-image.png'],
    },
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
  const editionLabel = getEditionLabel(server.edition);
  const address = getServerAddress(server);
  const gamemodes = getGamemodes(server);
  const pageUrl = `${SITE_URL}/server/${server.id}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "GameServer",
    "@id": `${pageUrl}#server`,
    "name": server.name,
    "description": server.description || `Join ${server.name}, a top Minecraft server on Connect MC.`,
    "url": pageUrl,
    "serverStatus": isOnline ? "Online" : "Offline",
    "playersOnline": server.players_online || 0,
    "game": {
      "@type": "VideoGame",
      "name": "Minecraft",
      "gamePlatform": edition === 'bedrock'
        ? ["Android", "iOS", "Windows", "Xbox", "PlayStation", "Nintendo Switch"]
        : edition === 'crossplay' || edition === 'both'
          ? ["Windows", "macOS", "Linux", "Android", "iOS", "Xbox", "PlayStation", "Nintendo Switch"]
          : ["Windows", "macOS", "Linux"],
    },
    "applicationCategory": "Game",
    "operatingSystem": edition === 'java' ? "Windows, macOS, Linux" : "Windows, macOS, Linux, Android, iOS, Xbox, PlayStation, Nintendo Switch",
    "inLanguage": ["en", "ml"],
    "isPartOf": {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      "name": "Connect MC",
      "url": SITE_URL,
    },
    ...(server.hide_ip
      ? {}
      : {
          "identifier": {
            "@type": "PropertyValue",
            "propertyID": "serverAddress",
            "value": address,
          },
        }),
    ...(server.discord_link || server.website_link || server.youtube_link
      ? {
          "sameAs": [server.website_link, server.discord_link, server.youtube_link].filter(Boolean),
        }
      : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Minecraft Servers",
        "item": `${SITE_URL}/servers`,
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": server.name,
        "item": pageUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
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
                  <span className="w-2 h-6 bg-[#3ca44a] inline-block rounded-sm"></span>
                  {server.name} IP Address &amp; How to Join
                </h2>

                {server.hide_ip ? (
                  <p className="text-[14px] md:text-[15px] leading-relaxed text-[#9ca3af] font-sans">
                    {server.name} is a whitelisted {editionLabel} Minecraft server, so its IP address is shared privately with approved players.
                    {server.discord_link
                      ? ' Join the server Discord to apply for the whitelist.'
                      : ' Contact the server owner to apply for the whitelist.'}
                  </p>
                ) : (
                  <>
                    <p className="text-[14px] md:text-[15px] leading-relaxed text-[#9ca3af] font-sans">
                      The Minecraft server IP address for <strong className="text-[#f3f4f6]">{server.name}</strong> is{' '}
                      <code className="mc-verbatim text-[#3ca44a] font-bold break-all">{address}</code>.
                      {' '}It is a {editionLabel} server{gamemodes.length > 0 ? ` featuring ${gamemodes.join(', ')}` : ''}
                      {' '}with {isOnline ? `${(server.players_online || 0).toLocaleString()} players online` : 'no players online right now'}.
                    </p>

                    <h3 className="mt-5 mb-3 text-xs font-black uppercase tracking-wider text-[#f3f4f6] font-mono">
                      How to join {server.name}
                    </h3>
                    <ol className="list-decimal list-inside space-y-2 text-[14px] leading-relaxed text-[#9ca3af] font-sans">
                      <li>
                        Open Minecraft {edition === 'bedrock'
                          ? 'Bedrock Edition (Windows, mobile, Xbox or PlayStation)'
                          : edition === 'crossplay' || edition === 'both'
                            ? 'Java or Bedrock Edition'
                            : 'Java Edition'}.
                      </li>
                      <li>Go to <strong className="text-[#f3f4f6]">Multiplayer → Add Server</strong>.</li>
                      <li>
                        Enter <strong className="text-[#f3f4f6]">{server.name}</strong> as the name and{' '}
                        <strong className="text-[#f3f4f6] break-all">{address}</strong> as the server address.
                      </li>
                      <li>Save the server, then select it and click <strong className="text-[#f3f4f6]">Join Server</strong>.</li>
                    </ol>
                  </>
                )}
              </div>

              <div className="bg-[#1b1c20] border border-[#2d3038] rounded p-5 md:p-6 shadow-[0_4px_0_0_#0c0d0e]">
                <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono border-b border-[#2d3038] pb-3 mb-4 flex items-center gap-2">
                  <span className="w-2 h-6 bg-[#00d2d3] inline-block rounded-sm"></span>
                  About Server
                </h2>
                <p className="text-[14px] md:text-[15px] leading-relaxed text-[#9ca3af] font-sans whitespace-pre-wrap">
                  {server.description || 'No description provided by the server administrator.'}
                </p>
              </div>
              
              {gamemodes.length > 0 && (
                <div className="bg-[#1b1c20] border border-[#2d3038] rounded p-5 md:p-6 shadow-[0_4px_0_0_#0c0d0e]">
                  <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono border-b border-[#2d3038] pb-3 mb-4 flex items-center gap-2">
                    <Gamepad2 size={18} className="text-[#f59e0b]" /> Active Gamemodes
                  </h2>
                  <div className="flex flex-wrap gap-2 md:gap-2.5">
                    {gamemodes.map((mode, index) => (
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
