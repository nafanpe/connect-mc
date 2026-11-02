import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ServerCard from '@/components/ServerCard';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const SITE_URL = 'https://www.connectmc.in';
const PAGE_SIZE = 24;

async function getServers(page) {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const res = await fetch(`${backendUrl}/api/servers?page=${page}&limit=${PAGE_SIZE}`, {
    next: { revalidate: 60 },
  });

  if (!res.ok) throw new Error(`Failed to load servers: ${res.status}`);

  const data = await res.json();
  return {
    servers: data.servers || [],
    total: data.total || 0,
    totalPages: Math.max(1, data.totalPages || 1),
  };
}

function pageHref(page) {
  return page === 1 ? '/servers' : `/servers?page=${page}`;
}

export async function generateMetadata({ searchParams }) {
  const params = await searchParams;
  const page = Math.max(1, parseInt(params?.page, 10) || 1);
  const isFirstPage = page === 1;

  const title = isFirstPage
    ? 'All Minecraft Servers – IP Addresses, Ports & Live Players'
    : `All Minecraft Servers – Page ${page}`;

  const description =
    'Browse every Minecraft server listed on Connect MC. Copy Java, Bedrock (MCPE) and crossplay server IPs and ports, check live player counts, gamemodes and vote for your favourites.';

  return {
    title: { absolute: `${title} | Connect MC` },
    description,
    alternates: {
      canonical: isFirstPage ? '/servers' : `/servers?page=${page}`,
    },
    openGraph: {
      title,
      description,
      url: isFirstPage ? '/servers' : `/servers?page=${page}`,
      siteName: 'Connect MC',
      locale: 'en_IN',
      type: 'website',
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: 'Connect MC Minecraft server list with IP addresses and live player counts',
        },
      ],
    },
  };
}

export default async function AllServersPage({ searchParams }) {
  const params = await searchParams;
  const requestedPage = Math.max(1, parseInt(params?.page, 10) || 1);

  const { servers, total, totalPages } = await getServers(requestedPage);
  if (requestedPage > totalPages) notFound();

  const page = requestedPage;
  const rankOffset = (page - 1) * PAGE_SIZE;

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: page === 1 ? 'All Minecraft Servers on Connect MC' : `All Minecraft Servers on Connect MC – Page ${page}`,
    numberOfItems: total,
    itemListElement: servers.map((server, index) => ({
      '@type': 'ListItem',
      position: rankOffset + index + 1,
      name: server.name,
      url: `${SITE_URL}/server/${server.id}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />

      <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
        <Navbar />

        <main className="max-w-7xl mx-auto px-6 py-8 md:py-10 w-full flex-1">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs font-mono text-[#9ca3af]">
            <Link href="/" className="hover:text-[#f3f4f6] transition-colors">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-[#f3f4f6]">All Servers</span>
          </nav>

          <header className="mb-8 pb-6 border-b border-[#2d3038]">
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-[#f3f4f6] font-sans">
              All Minecraft Servers – IPs, Ports &amp; Live Players
            </h1>
            <p className="text-[#9ca3af] text-sm md:text-base mt-3 font-sans max-w-3xl leading-relaxed">
              Browse all {total.toLocaleString()} Minecraft servers listed on Connect MC.
              Every listing includes the server IP address, port, edition, gamemodes and live player count,
              so you can copy an IP and join a Java, Bedrock (MCPE) or crossplay server in seconds.
            </p>
          </header>

          {servers.length === 0 ? (
            <div className="text-center py-16 bg-[#1b1c20] border border-[#2d3038] border-dashed rounded text-[#9ca3af] text-sm font-mono">
              No Minecraft servers listed yet. Be the first to add one!
            </div>
          ) : (
            <>
              <div className="space-y-4 font-original">
                {servers.map((server, index) => (
                  <ServerCard
                    key={server.id}
                    server={server}
                    rank={rankOffset + index + 1}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Server list pagination"
                  className="flex flex-col items-center gap-3 mt-8 pt-4 border-t border-[#2d3038] sm:flex-row sm:justify-between"
                >
                  <span className="text-xs text-[#9ca3af] font-mono whitespace-nowrap">
                    Page {page} of {totalPages} &nbsp;·&nbsp; {total} servers
                  </span>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {page > 1 ? (
                      <Link
                        href={pageHref(page - 1)}
                        rel="prev"
                        className="mc-btn mc-btn--secondary flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold border border-[#2d3038] bg-[#16171b] text-[#9ca3af] hover:text-[#f3f4f6] hover:border-[#3ca44a] transition-all"
                      >
                        <ChevronLeft size={14} /> Prev
                      </Link>
                    ) : (
                      <span className="mc-btn mc-btn--secondary flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold border border-[#2d3038] bg-[#16171b] text-[#9ca3af] opacity-30">
                        <ChevronLeft size={14} /> Prev
                      </span>
                    )}

                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                      .reduce((acc, p, idx, arr) => {
                        if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((p, i) =>
                        p === '…' ? (
                          <span key={`ellipsis-${i}`} className="text-[#9ca3af] font-mono text-xs px-1">…</span>
                        ) : (
                          <Link
                            key={p}
                            href={pageHref(p)}
                            aria-current={p === page ? 'page' : undefined}
                            className={`mc-btn ${p === page ? '' : 'mc-btn--secondary'} w-8 h-8 flex items-center justify-center rounded text-xs font-mono font-bold border transition-all ${
                              p === page
                                ? 'bg-[#3ca44a] border-[#47c458] text-[#00320b] shadow-[0_2px_0_0_#1e5c2b]'
                                : 'bg-[#16171b] border-[#2d3038] text-[#9ca3af] hover:text-[#f3f4f6] hover:border-[#3ca44a]'
                            }`}
                          >
                            {p}
                          </Link>
                        )
                      )}

                    {page < totalPages ? (
                      <Link
                        href={pageHref(page + 1)}
                        rel="next"
                        className="mc-btn mc-btn--secondary flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold border border-[#2d3038] bg-[#16171b] text-[#9ca3af] hover:text-[#f3f4f6] hover:border-[#3ca44a] transition-all"
                      >
                        Next <ChevronRight size={14} />
                      </Link>
                    ) : (
                      <span className="mc-btn mc-btn--secondary flex items-center gap-1 px-3 py-1.5 rounded text-xs font-mono font-bold border border-[#2d3038] bg-[#16171b] text-[#9ca3af] opacity-30">
                        Next <ChevronRight size={14} />
                      </span>
                    )}
                  </div>
                </nav>
              )}
            </>
          )}
        </main>

        <Footer />
      </div>
    </>
  );
}
