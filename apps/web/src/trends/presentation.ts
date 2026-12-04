import { groupPublicSignals, type PublicSnapshot } from './public-signals';
export function searchBucket(value: string | null): number | null {
  const match=/^([\d,]+(?:\.\d+)?)\s*([KMB])?\+$/i.exec(value?.trim()??'');
  if(!match)return null;
  const number=Number(match[1]!.replaceAll(',',''))*({K:1000,M:1000000,B:1000000000}[match[2]?.toUpperCase()??'']??1);
  return Number.isFinite(number)&&number>=0?number:null;
}
export function radarPresentation(snapshots:PublicSnapshot[],asOf:number) {
  const topics=groupPublicSignals(snapshots,asOf).map(topic=>{
    const samples=topic.rows.filter(row=>row.source==='google-trends').sort((a,b)=>a.observedAt.localeCompare(b.observedAt));
    const latest=samples.at(-1);
    const news=latest?.news??[];
    const summary=news.length?`Current reporting centers on: ${news[0]!.title}${news[0]!.title.match(/[.!?]$/)?'':'.'}${news[1]?` Also in the coverage: ${news[1].title}${news[1].title.match(/[.!?]$/)?'':'.'}`:''}`:'No news context was supplied with this observation yet. The reason for the search spike has not been established.';
    return {...topic,samples,news,summary,searchLevel:searchBucket(latest?.volume??null),firstSeen:samples[0]?.observedAt??null,
      hasHistory:new Set(samples.map(row=>row.observedAt)).size>1};
  }).filter(topic=>topic.samples.length>0).sort((a,b)=>(b.searchLevel??-1)-(a.searchLevel??-1)||a.title.localeCompare(b.title));
  return {topics,withHistory:topics.filter(topic=>topic.hasHistory).length,withoutHistory:topics.filter(topic=>!topic.hasHistory).length};
}
