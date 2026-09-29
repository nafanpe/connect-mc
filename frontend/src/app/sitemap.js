export default async function sitemap() {
  const baseUrl = 'https://www.connectmc.in';

  // Static pages that should always be indexed
  const staticRoutes = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1,
    },
    {
      url: `${baseUrl}/add`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ];

  try {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    
    const response = await fetch(`${backendUrl}/api/servers`, { 
      next: { revalidate: 3600 } 
    });
    
    if (!response.ok) throw new Error('Failed to fetch servers');
    
    const data = await response.json();

    // If you add individual server pages in the future, 
    // uncomment and adjust this:
    // const dynamicRoutes = data.servers.map((server) => ({
    //   url: `${baseUrl}/server/${server.id}`,
    //   lastModified: new Date(), 
    //   changeFrequency: 'daily',
    //   priority: 0.8,
    // }));
    // return [...staticRoutes, ...dynamicRoutes];

    return staticRoutes;
    
  } catch (error) {
    console.error("Sitemap generation failed: ", error);
    return staticRoutes; 
  }
}
