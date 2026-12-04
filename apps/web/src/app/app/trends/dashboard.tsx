'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { groupPublicSignals, MARKETS, type PublicSignal, type PublicSnapshot } from '../../../trends/public-signals';
import './trends.css';
type Audience = { ages:{label:string;percentage:number}[]; genders:{label:string;percentage:number}[]; countries:{label:string;percentage:number}[] };
function RankGraph({rows}:{rows:PublicSignal[]}) {
  const sorted=[...rows].sort((a,b)=>a.observedAt.localeCompare(b.observedAt));
  if(sorted.length<2)return <p className="trend-muted">History is building. Two observations are needed for a graph.</p>;
  const min=Date.parse(sorted[0]!.observedAt),max=Date.parse(sorted.at(-1)!.observedAt);
  const lowest=Math.max(2,...sorted.map(row=>row.rank));
  const points=sorted.map(row=>`${20+(Date.parse(row.observedAt)-min)/Math.max(1,max-min)*540},${20+(row.rank-1)/(lowest-1)*100}`).join(' ');
  return <figure><svg viewBox="0 0 580 150" role="img" aria-label="Feed position over time. Higher position appears at the top.">
    <path d="M20 20H560 M20 120H560" stroke="#d7e5e5" fill="none"/><polyline points={points} stroke="#296b68" strokeWidth="3" fill="none"/>
    <text x="20" y="145" fontSize="11">{new Date(min).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</text>
    <text x="470" y="145" fontSize="11">{new Date(max).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</text>
  </svg><figcaption>Feed position #{sorted[0]!.rank} → #{sorted.at(-1)!.rank}. Rank 1 is highest. Feed position is not growth or view count.</figcaption></figure>;
}
export function AutomatedTrends({snapshots,error,audience,creatorName}:{snapshots:PublicSnapshot[];error:string|null;audience:Audience|null;creatorName?:string}) {
  const router=useRouter();
  const [query,setQuery]=useState(''),[market,setMarket]=useState('ALL'),[source,setSource]=useState('ALL');
  const [watched,setWatched]=useState<string[]>([]),[onlyWatched,setOnlyWatched]=useState(false);
  useEffect(()=>{const timer=setInterval(()=>router.refresh(),300_000);return()=>clearInterval(timer);},[router]);
  // Local watch filters contain public topics only, never creator data.
  useEffect(()=>{try{const value=JSON.parse(localStorage.getItem('emg-trend-watch-v1')??'[]');if(Array.isArray(value))setWatched(value.filter((x):x is string=>typeof x==='string').slice(0,100));}catch{}},[]);
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>setNow(Date.now()),[snapshots]);
  const grouped=useMemo(()=>groupPublicSignals(snapshots,now),[snapshots,now]);
  const filtered=grouped.filter(row=>(!query||row.key.includes(query.toLocaleLowerCase().trim()))&&(!onlyWatched||watched.includes(row.key))&&row.latest.some(signal=>(market==='ALL'||signal.market===market)&&(source==='ALL'||signal.source===source)));
  const latest=snapshots.at(-1);
  function toggle(key:string){const next=watched.includes(key)?watched.filter(x=>x!==key):[...watched,key].slice(-100);setWatched(next);try{localStorage.setItem('emg-trend-watch-v1',JSON.stringify(next));}catch{}}
  return <div className="trend-dashboard">
    <section className="trend-hero"><div><span className="trend-eyebrow">EMG · EXTERNAL INTELLIGENCE</span><h2>Find the next conversation.</h2><p>Automatic discovery across search and public attention signals. Review the evidence, then choose an opportunity.</p></div><span className="trend-pill">INTERNAL ONLY</span></section>
    <div className="trend-stats"><article><strong>{grouped.length}</strong><span>Fresh topics</span></article><article><strong>{MARKETS.length}</strong><span>Search markets monitored</span></article><article><strong>{grouped.filter(x=>x.corroborated).length}</strong><span>Cross-source topic matches</span></article><article><strong>10 min</strong><span>Scheduled collection cadence</span></article></div>
    {error&&<p role="status" className="trend-notice">{error}</p>}
    {latest&&<p className="trend-muted">Latest stored collection: {latest.collectedAt}. Graphs accumulate from collection start; they do not reconstruct earlier activity.</p>}
    <section className="trend-card"><h3>Explore the radar</h3><div className="trend-filters">
      <label>Search collected topics<input value={query} maxLength={200} placeholder="Food, finance, DIY…" onChange={e=>setQuery(e.target.value)}/></label>
      <label>Country<select value={market} onChange={e=>setMarket(e.target.value)}><option value="ALL">All markets</option>{MARKETS.map(code=><option key={code}>{code}</option>)}<option value="UNKNOWN">Geography unavailable</option></select></label>
      <label>Source<select value={source} onChange={e=>setSource(e.target.value)}><option value="ALL">All sources</option><option value="google-trends">Google search</option><option value="wikipedia">Wikipedia attention</option></select></label>
      <label><input type="checkbox" checked={onlyWatched} onChange={e=>setOnlyWatched(e.target.checked)}/> My watched topics</label>
    </div><p className="trend-muted">Stars save a filter in this browser. Automatic collection runs for every employee, even when the dashboard is closed.</p>
    {query.trim()&&<p>Research any topic: <a target="_blank" rel="noreferrer" href={`https://trends.google.com/trends/explore?q=${encodeURIComponent(query.trim())}`}>Google Trends</a> · <a target="_blank" rel="noreferrer" href={`https://www.tiktok.com/search?q=${encodeURIComponent(query.trim())}`}>TikTok search</a>. These open source research; they do not add measured data to Loop.</p>}
    </section>
    <div className="trend-grid">{filtered.slice(0,100).map(trend=><article className="trend-card" key={trend.key}><div className="trend-title"><h3>{trend.title}</h3><button type="button" aria-label={`${watched.includes(trend.key)?'Unwatch':'Watch'} ${trend.title}`} onClick={()=>toggle(trend.key)}>{watched.includes(trend.key)?'★':'☆'}</button></div>
      <span className="trend-pill">{trend.corroborated?'Independent source match':'Discovery · needs validation'}</span>
      <p>{[...new Set(trend.latest.map(row=>row.market==='UNKNOWN'?'Global / unspecified':row.market))].join(' · ')}</p>
      {trend.latest.filter(row=>(market==='ALL'||row.market===market)&&(source==='ALL'||row.source===source)).map(row=><details open key={row.source+row.market}><summary>{row.source==='google-trends'?'Google search':'Wikipedia'} · {row.market} · #{row.rank}</summary><p>{row.volume??'Volume not supplied'}</p><RankGraph rows={trend.rows.filter(sample=>sample.source===row.source&&sample.market===row.market)}/><a href={row.url} target="_blank" rel="noreferrer">Inspect original source ↗</a><p className="trend-muted">Published {row.publishedAt} · observed {row.observedAt}</p></details>)}
      <p className="trend-muted">Topic demographics: unavailable from these feeds. Cross-source matches support investigation; they do not establish impending virality.</p>
    </article>)}</div>
    {filtered.length===0&&<p className="trend-card">No fresh matching observations. Try a different filter or inspect source health below.</p>}
    {filtered.length>100&&<p>Showing the first 100 matches. Narrow your search to inspect more.</p>}
    <section className="trend-card"><h3>Authorized creator audience {creatorName?`· ${creatorName}`:''}</h3><p>Creator Hub audience context for planning content fit. These percentages describe this creator’s audience, and do not measure who is following a particular trend.</p>
      {audience?<div className="trend-audiences">{(['ages','genders','countries'] as const).map(dimension=><div key={dimension}><h4>{dimension}</h4>{audience[dimension].length?audience[dimension].map(row=><div key={row.label}><span>{row.label} · {(row.percentage*100).toFixed(1)}%</span><meter min={0} max={1} value={row.percentage}/></div>):<p>Not supplied</p>}</div>)}</div>:<p>No authorized demographic snapshot available for your access level or selected creator.</p>}
    </section>
    <section className="trend-card"><h3>Source coverage and health</h3><p>Google: US, UK, Canada, Australia and India. Wikipedia: English-language daily attention, two-day delay; geography unavailable. TikTok: authorized Creator Hub snapshots and manual research. Platform-wide TikTok trend collection is not yet connected.</p><div className="trend-health">{latest?.runs.map(run=><p key={run.source+run.market}><strong>{run.source} · {run.market}</strong><span>{run.status} · {run.count} observations · {run.checkedAt}</span></p>)}</div><p>Age, gender, city-level interest, Instagram, Reddit and additional providers require source-specific access and validation. Missing data remains visible as unavailable.</p></section>
  </div>;
}
