export default function sitemap() {
  return [
    {
      url: 'https://connectmc.in',
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    // Later, you can fetch your database here and map() 
    // through your individual Minecraft servers to add them automatically.
  ]
}