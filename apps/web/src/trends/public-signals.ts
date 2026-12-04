// Public demand signals only. Creator/account data never enters this shared archive.
export const MARKETS = ['US', 'GB', 'CA', 'AU', 'IN'] as const;
export type PublicSignal = { topic: string; source: 'google-trends' | 'wikipedia'; market: string; rank: number; volume: string | null; observedAt: string; publishedAt: string; url: string };
export type SourceRun = { source: string; market: string; status: 'ok' | 'unavailable' | 'rate-limited'; count: number; checkedAt: string };
export type PublicSnapshot = { version: 1; collectedAt: string; signals: PublicSignal[]; runs: SourceRun[] };
export const normalizeTopic = (text: string) => text.normalize('NFKC').toLocaleLowerCase('en-US').replace(/[_\s]+/g, ' ').trim();
const decode = (text: string) => text.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').replace(/&(amp|quot|apos|lt|gt);/g, (_, key: string) => ({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'}[key]!));
export function parseGoogleFeed(xml: string, market: string, observedAt: string): PublicSignal[] {
  if (xml.length > 512_000 || !xml.includes('<channel>')) throw Error('INVALID_FEED');
  const result: PublicSignal[] = [];
  for (const match of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 50)) {
    const item = match[1]!;
    const topic = decode(/<title>([\s\S]*?)<\/title>/.exec(item)?.[1] ?? '').trim();
    const date = Date.parse(/<pubDate>([^<]+)<\/pubDate>/.exec(item)?.[1] ?? '');
    if (!topic || topic.length > 200 || !Number.isFinite(date) || date > Date.parse(observedAt)) continue;
    result.push({topic, source:'google-trends', market, rank:result.length + 1, volume: /<ht:approx_traffic>([^<]{1,30})<\/ht:approx_traffic>/.exec(item)?.[1] ?? null,
      observedAt, publishedAt:new Date(date).toISOString(), url:`https://trends.google.com/trends/explore?geo=${market}&q=${encodeURIComponent(topic)}`});
  }
  return result;
}
export async function collectPublicSignals(now: Date, request: typeof fetch = fetch): Promise<PublicSnapshot> {
  const collectedAt = now.toISOString();
  const targets: {source:string;market:string;url:string}[] = MARKETS.map(market => ({source:'google-trends',market,url:`https://trends.google.com/trending/rss?geo=${market}`}));
  // Daily Wikipedia demand is independent of Google search; language is NOT geography.
  const day = new Date(now.getTime() - 48 * 3600_000).toISOString().slice(0,10);
  targets.push({source:'wikipedia', market:'UNKNOWN', url:`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia.org/all-access/${day.replaceAll('-','/')}`});
  const batches = await Promise.all(targets.map(async target => {
    const run: SourceRun = {source:target.source,market:target.market,status:'unavailable',count:0,checkedAt:collectedAt};
    try {
      let response: Response | undefined;
      // One retry for transient server failures. Retry-After is respected by deferring 429s to the next scheduled run.
      for (let attempt=0; attempt<2; attempt++) {
        response = await request(target.url, {signal:AbortSignal.timeout(6000),redirect:'error',cache:'no-store',headers:{'User-Agent':'EMGLoopTrendIntelligence/1.0 (https://app.emgloop.com)'}});
        if (response.status < 500) break;
      }
      if (response?.status === 429) {run.status='rate-limited'; return {signals:[],run};}
      if (!response?.ok) return {signals:[],run};
      const body = await response.text();
      if (body.length > 1_000_000) return {signals:[],run};
      let signals: PublicSignal[];
      if (target.source === 'google-trends') signals=parseGoogleFeed(body,target.market,collectedAt);
      else {
        const data=JSON.parse(body);
        const articles=data?.items?.[0]?.articles;
        if (!Array.isArray(articles)) return {signals:[],run};
        signals=articles.slice(0,100).flatMap((row: {article?:unknown;rank?:unknown;views?:unknown}) => {
          if(typeof row.article!=='string'||row.article.length>200||row.article.includes(':')||row.article==='Main_Page'||!Number.isSafeInteger(row.rank)||!Number.isSafeInteger(row.views))return [];
          return [{topic:row.article.replaceAll('_',' '),source:'wikipedia' as const,market:'UNKNOWN',rank:row.rank as number,volume:`${row.views} daily page views`,publishedAt:day+'T00:00:00.000Z',observedAt:collectedAt,url:`https://en.wikipedia.org/wiki/${encodeURIComponent(row.article)}`}];
        });
      }
      run.status='ok';run.count=signals.length;return {signals,run};
    } catch {return {signals:[],run};}
  }));
  return {version:1,collectedAt,signals:batches.flatMap(batch=>batch.signals),runs:batches.map(batch=>batch.run)};
}

export function groupPublicSignals(snapshots: PublicSnapshot[], asOf: number) {
  const visible=snapshots.filter(row=>Date.parse(row.collectedAt)<=asOf).sort((a,b)=>a.collectedAt.localeCompare(b.collectedAt));
  const topics=new Map<string, PublicSignal[]>();
  for(const snapshot of visible) for(const signal of snapshot.signals) {
    if(Date.parse(signal.observedAt)>asOf)continue;
    const key=normalizeTopic(signal.topic);
    const rows=topics.get(key)??[];
    if(!rows.some(row=>row.source===signal.source&&row.market===signal.market&&row.observedAt===signal.observedAt))rows.push(signal);
    topics.set(key,rows);
  }
  return [...topics.entries()].map(([key,rows])=>{
    const latestBySeries=new Map<string,PublicSignal>();
    for(const row of rows)latestBySeries.set(`${row.source}:${row.market}`,row);
    const latest=[...latestBySeries.values()].filter(row=>asOf-Date.parse(row.observedAt)<3600_000);
    const sources=new Set(latest.map(row=>row.source));
    return {key,title:rows.at(-1)!.topic,rows,latest,corroborated:sources.size>1};
  }).filter(row=>row.latest.length>0).sort((a,b)=>Number(b.corroborated)-Number(a.corroborated)||Math.min(...a.latest.map(row=>row.rank))-Math.min(...b.latest.map(row=>row.rank)));
}
