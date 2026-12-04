import 'server-only';

const feed = 'https://trends.google.com/trending/rss?geo=US';
const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

export async function googleTrendingNow() {
  try {
    const response = await fetch(feed, { next: { revalidate: 300 }, redirect: 'error', signal: AbortSignal.timeout(3500) });
    if (!response.ok) return null;
    const xml = await response.text();
    if (xml.length > 512_000 || !xml.includes('<channel>')) return null;
    return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 20).flatMap(match => {
      const title = /<title>([\s\S]*?)<\/title>/.exec(match[1]!)?.[1]
        ?.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').replace(/&(amp|quot|apos|lt|gt);/g, (_, code) => entities[code]!).trim();
      const time = Date.parse(/<pubDate>([^<]+)<\/pubDate>/.exec(match[1]!)?.[1] ?? '');
      if (!title || title.length > 200 || !Number.isFinite(time)) return [];
      return [{ title, publishedAt: new Date(time).toISOString() }];
    });
  } catch {
    return null;
  }
}
