import type { MetadataRoute } from 'next';

const SERVER_API_BASE =
  process.env.INTERNAL_API_URL?.replace(/\/api(?:\/:path\*)?\/?$/, '') ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://api:4000';

const BASE_URL = 'https://sipaka.my.id';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${BASE_URL}/katalog`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE_URL}/asisten-ai`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/neuron`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/forum`, lastModified: now, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE_URL}/glosarium`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/repositori`, lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${BASE_URL}/tentang`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
  ];

  const fallbackSlugs = ['ite', 'uu-1-2023', 'uu-27-2022', 'uu-40-2007', 'pp-71-2019'];

  try {
    const res = await fetch(`${SERVER_API_BASE}/api/v1/instruments?all=true`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const json = await res.json();
      const items = Array.isArray(json?.data) ? json.data : [];
      if (items.length > 0) {
        const lawRoutes: MetadataRoute.Sitemap = items
          .filter((item: { slug?: string }) => Boolean(item.slug))
          .map((item: { slug: string; promulgatedAt?: string }) => ({
            url: `${BASE_URL}/uu/${item.slug}`,
            lastModified: item.promulgatedAt ? new Date(item.promulgatedAt) : now,
            changeFrequency: 'weekly' as const,
            priority: 0.85,
          }));
        return [...staticRoutes, ...lawRoutes];
      }
    }
  } catch {
    // Fallback saat build tanpa API aktif
  }

  return [
    ...staticRoutes,
    ...fallbackSlugs.map((slug) => ({
      url: `${BASE_URL}/uu/${slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.85,
    })),
  ];
}
