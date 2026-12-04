import type {TrendResearchBrief} from '@emgloop/shared';
export type ResearchBrief=TrendResearchBrief&{researchedAt:string;expiresAt:string};
export function ResearchExplanation({brief,status}:{brief?:ResearchBrief;status:string}){
 if(!brief)return <div className="radar-research-pending"><strong>Research pending</strong><p>Loop is checking current reporting for the specific event behind this search topic.</p><small>{status}</small></div>;
 return <div className="radar-researched-brief"><p><strong>What happened: </strong>{brief.whatHappened}</p><p><strong>Likely reason for attention: </strong>{brief.likelyTrigger}</p><small>{brief.confidence==='MEDIUM'?'Moderate evidence':'Limited evidence'} · {brief.uncertainty}</small><div className="radar-research-sources">{brief.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title} ↗</a>)}</div><small>Researched {new Date(brief.researchedAt).toLocaleString('en-US',{timeZone:'America/New_York'})} ET · search causation is inferred, not proven.</small></div>;
}
