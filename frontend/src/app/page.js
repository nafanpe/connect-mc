import Navbar from '@/components/Navbar';
import ServerCard from '@/components/ServerCard';
import Sidebar from '@/components/Sidebar';
import Footer from '@/components/Footer';

async function getServers() {
  try {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const res = await fetch(`${backendUrl}/api/servers`, {
      next: { revalidate: 60 },
    });

    if (!res.ok) throw new Error('Failed to fetch servers');
    const data = await res.json();
    return data.servers || [];
  } catch (err) {
    console.error('Failed to load servers for SSR:', err);
    return [];
  }
}

export default async function Home() {
  const servers = await getServers();

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Top Minecraft Servers in Kerala & India",
    "description": "Community-ranked Minecraft server list featuring the best Kerala SMP, lifesteal, survival, bedwars, and anarchy servers. Java, Bedrock (MCPE), and crossplay supported.",
    "numberOfItems": servers.length,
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
            Kerala Minecraft Server List
          </h1>
          <p className="text-[#9ca3af] text-base mt-2 font-sans max-w-2xl">
            Discover and vote for the best Mallu SMP, lifesteal, survival, bedwars, and anarchy Minecraft servers from Kerala & India. 
            Java Edition, Bedrock (MCPE), and crossplay servers — ranked by the community.
          </p>
        </section>

        <main className="max-w-7xl mx-auto px-6 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-8 w-full flex-1">
          
          <div className="lg:col-span-8">
            <div className="flex justify-between items-center mb-6 pb-3 border-b border-[#2d3038]">
              <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono flex items-center gap-2">
                <span className="w-2 h-6 bg-[#3ca44a] inline-block rounded-sm"></span>
                Top Ranked Servers
              </h2>
              <span className="text-xs text-[#9ca3af] font-mono bg-[#16171b] px-2 py-1 rounded border border-[#2d3038]">
                Sorted by Votes
              </span>
            </div>

            {servers.length === 0 ? (
              <div className="text-center py-16 bg-[#1b1c20] border border-[#2d3038] border-dashed rounded text-[#9ca3af] text-sm font-mono">
                No Minecraft servers listed yet. Be the first to add one!
              </div>
            ) : (
              <div className="space-y-4">
                {servers.map((server, index) => (
                  <ServerCard
                    key={server.id}
                    server={server}
                    rank={index + 1}
                  />
                ))}
              </div>
            )}
          </div>

          <Sidebar />
        </main>

        <section className="sr-only" aria-label="About Connect MC">
          <h2>About Connect MC – Kerala&apos;s Minecraft Server Directory</h2>
          <p>
            Connect MC (connectmc.in) is the largest Minecraft server list for Kerala and India. 
            Browse and discover Malayalam Minecraft servers including Mallu SMPs, survival servers, 
            lifesteal servers, bedwars servers, anarchy servers, skyblock servers, and more.
            We support Java Edition, Bedrock Edition (MCPE), and crossplay servers. 
            Vote for your favourite servers and help them climb the rankings.
            Whether you&apos;re looking for a Kerala SMP, an Indian Minecraft server, or the best 
            Malayalam gaming community, Connect MC has you covered.
          </p>
        </section>

        <Footer />
      </div>
    </>
  );
}
