export const revalidate = 3600;

const BASE_URL = 'https://www.connectmc.in';
const PAGE_SIZE = 250;
const MAX_PAGES = 40; // Keeps the sitemap well under Google's 50,000 URL limit.

async function getAllServers() {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const servers = [];
  let page = 1;
  let totalPages = 1;

  try {
    do {
      const response = await fetch(
        `${backendUrl}/api/servers?page=${page}&limit=${PAGE_SIZE}`,
        { next: { revalidate: 3600 } }
      );

      if (!response.ok) break;

      const data = await response.json();
      servers.push(...(data.servers || []));
      totalPages = Math.min(data.totalPages || 1, MAX_PAGES);
      page += 1;
    } while (page <= totalPages);
  } catch (error) {
    console.error('Sitemap server fetch failed:', error);
  }

  return servers;
}

export default async function sitemap() {
  const servers = await getAllServers();

  const staticRoutes = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1,
    },
    {
      url: `${BASE_URL}/servers`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/add`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];

  const serverRoutes = servers.map((server) => ({
    url: `${BASE_URL}/server/${server.id}`,
    lastModified: server.created_at ? new Date(server.created_at) : new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  return [...staticRoutes, ...serverRoutes];
}
