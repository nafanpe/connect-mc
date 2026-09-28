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

  return <HomeClient initialServers={servers} />;
}
