import HomeClient from './HomeClient';

// This is a React Server Component — it runs on the server at request time.
// Google will see the fully rendered HTML with all server data already in the page.
async function getServers() {
  try {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const res = await fetch(`${backendUrl}/api/servers`, {
      next: { revalidate: 60 }, // Re-fetch fresh data every 60 seconds (ISR)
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

  // ItemList schema — Google recognizes this as a rich result type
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
      "url": `https://connectmc.in/server/${server.id}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <HomeClient initialServers={servers} />
    </>
  );
}
