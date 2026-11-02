import Navbar from '@/components/Navbar';
import ServerList from '@/components/ServerList';
import Sidebar from '@/components/Sidebar';
import Footer from '@/components/Footer';
import Link from 'next/link';

export const metadata = {
  alternates: {
    canonical: '/',
  },
};

async function getServers() {
  try {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const res = await fetch(`${backendUrl}/api/servers?page=1&limit=8`, {
      next: { revalidate: 60 },
    });

    if (!res.ok) throw new Error('Failed to fetch servers');
    const data = await res.json();
    return {
      servers: data.servers || [],
      total: data.total || 0,
      totalPages: data.totalPages || 1,
    };
  } catch (err) {
    console.error('Failed to load servers for SSR:', err);
    return { servers: [], total: 0, totalPages: 1 };
  }
}

export default async function Home() {
  const { servers, total, totalPages } = await getServers();

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Top Minecraft Servers in Kerala & India",
    "description": "Community-ranked Minecraft server list featuring the best Kerala SMP, lifesteal, survival, bedwars, and anarchy servers. Java, Bedrock (MCPE), and crossplay supported.",
    "numberOfItems": total,
    "itemListElement": servers.slice(0, 10).map((server, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "name": server.name,
      "url": `https://www.connectmc.in/server/${server.id}`,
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

        <section className="max-w-7xl mx-auto px-6 pt-12 pb-8 w-full border-b border-[#2d3038] mb-8 bg-[#121316]">
          <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#f3f4f6] font-sans">
            Kerala Minecraft Server List – IPs, Ports &amp; Live Players
          </h1>
          <p className="text-[#9ca3af] text-base mt-2 font-sans max-w-2xl">
            Discover the best Mallu Minecraft servers from Kerala — copy server IP addresses,
            check live player counts, and vote for your favourites. Java, Bedrock &amp; crossplay.
          </p>
        </section>

        <main className="max-w-7xl mx-auto px-6 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-8 w-full flex-1">
          
          <div className="lg:col-span-8">
            <ServerList
              initialServers={servers}
              initialTotal={total}
              initialTotalPages={totalPages}
            />

            <div className="mt-6 text-center">
              <Link
                href="/servers"
                className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#9ca3af] hover:text-[#3ca44a] transition-colors"
              >
                Browse all {total} Minecraft servers →
              </Link>
            </div>
          </div>

          <Sidebar />
        </main>

        <section className="max-w-7xl mx-auto px-6 pb-16 w-full" aria-label="About Connect MC">
          <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-6 md:p-8">
            <h2 className="text-lg md:text-xl font-black text-[#f3f4f6] font-sans mb-3">
              About Connect MC – Kerala&apos;s Minecraft Server Directory
            </h2>
            <p className="text-sm md:text-[15px] leading-relaxed text-[#9ca3af] font-sans">
              Connect MC (connectmc.in) is a Minecraft server list for Kerala and India. Browse and
              discover Malayalam Minecraft servers including Mallu SMPs, survival servers, lifesteal
              servers, bedwars servers, anarchy servers, skyblock servers, and more. We support Java
              Edition, Bedrock Edition (MCPE), and crossplay servers. Vote for your favourite servers
              and help them climb the rankings.
            </p>
            <p className="mt-3 text-sm md:text-[15px] leading-relaxed text-[#9ca3af] font-sans">
              Every listing shows the Minecraft server IP address, port, edition, gamemodes and live
              player count, so you can copy a server IP and join in seconds. Looking for a Kerala SMP,
              an Indian Minecraft server, or a Malayalam gaming community? Start with the{' '}
              <Link href="/servers" className="text-[#3ca44a] hover:underline">
                full Minecraft server list
              </Link>
              .
            </p>
          </div>
        </section>

        <Footer />
      </div>
    </>
  );
}

