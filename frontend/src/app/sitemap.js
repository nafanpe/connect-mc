// app/sitemap.js
export default async function sitemap() {
  const baseUrl = 'https://connectmc.in';

  // 1. Define your static core pages
  const staticRoutes = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    }
    // You can add other static routes like /dashboard or /about here
  ];

  try {
    // 2. Fetch servers from your Express backend
    // Replace with your deployed backend URL in production (e.g., process.env.NEXT_PUBLIC_API_URL)
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    
    // next: { revalidate: 3600 } caches the sitemap for 1 hour to prevent DB overload
    const response = await fetch(`${backendUrl}/api/servers`, { 
      next: { revalidate: 3600 } 
    });
    
    if (!response.ok) throw new Error('Failed to fetch servers');
    
    const data = await response.json();

    // 3. Map backend data to Next.js sitemap format
    const dynamicRoutes = data.servers.map((server) => ({
      url: `${baseUrl}/server/${server.id}`, // Adjust this if your frontend route is different
      lastModified: new Date(), 
      changeFrequency: 'always', // Tells Google the server player count/status changes often
      priority: 0.8,
    }));

    return [...staticRoutes, ...dynamicRoutes];
    
  } catch (error) {
    console.error("Sitemap generation failed: ", error);
    // Fallback: If your backend is down, still return the homepage so Google doesn't throw a 404
    return staticRoutes; 
  }
}