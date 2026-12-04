import type { AiTaskOutput, AiOutputRejection, AiTaskDefinition } from './task';
import type { AiToolSpec } from './provider';
export const TREND_RESEARCH_SCHEMA_ID = 'trend-research.v1';
export interface TrendResearchBrief {
  key:string; whatHappened:string; likelyTrigger:string; uncertainty:string;
  confidence:'LOW'|'MEDIUM'; sources:{title:string;url:string}[];
}
const text={type:'string'};
export const TREND_RESEARCH_SCHEMA = {
 type:'object',additionalProperties:false,required:['schemaId','briefs'],properties:{
 schemaId:{type:'string',enum:[TREND_RESEARCH_SCHEMA_ID]},briefs:{type:'array',items:{
 type:'object',additionalProperties:false,required:['key','whatHappened','likelyTrigger','uncertainty','confidence','sources'],
 properties:{key:text,whatHappened:text,likelyTrigger:text,uncertainty:text,confidence:{type:'string',enum:['LOW','MEDIUM']},
 sources:{type:'array',items:{type:'object',additionalProperties:false,required:['title','url'],properties:{title:text,url:text}}}}
 }}}};
// This capability is restricted to this public-evidence task; existing private tasks stay tool-free.
export function trendResearchTools(task:Pick<AiTaskDefinition,'taskId'|'outputSchemaId'|'tools'>): readonly AiToolSpec[] {
 return task.taskId==='trend.research' && task.outputSchemaId===TREND_RESEARCH_SCHEMA_ID && task.tools.length===1 && task.tools[0]==='public_web_search'
 ? [{name:'public_web_search',description:'Read public web reporting; US relevance',schema:{},writes:false}] : [];
}
export function safeResearchUrl(value:unknown):value is string {
 if(typeof value!=='string'||value.length>2000)return false;
 try {const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.')&&!/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname);}catch{return false;}
}
export function parseTrendResearch(value:unknown):AiTaskOutput|null {
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>;
 if(v.schemaId!==TREND_RESEARCH_SCHEMA_ID||!Array.isArray(v.briefs)||v.briefs.length<1||v.briefs.length>4||!Array.isArray(v.verifiedSources))return null;
 // Only URLs observed in the provider's actual web-search response qualify, never invented model URLs.
 const verified=new Set(v.verifiedSources.filter(safeResearchUrl));
 const briefs:TrendResearchBrief[]=[];
 for(const item of v.briefs){
  if(!item||typeof item!=='object')return null;
  const b=item as Record<string,unknown>;
  for(const name of ['key','whatHappened','likelyTrigger','uncertainty'])if(typeof b[name]!=='string'||!b[name]||String(b[name]).length>(name==='key'?300:1800))return null;
  if(!['LOW','MEDIUM'].includes(String(b.confidence))||!Array.isArray(b.sources)||b.sources.length<1||b.sources.length>5)return null;
  const sources:TrendResearchBrief['sources']=[];
  for(const s of b.sources){if(!s||typeof s!=='object'||typeof s.title!=='string'||!s.title||s.title.length>400||!safeResearchUrl(s.url)||!verified.has(s.url))return null;sources.push({title:s.title,url:s.url});}
  if(briefs.some(x=>x.key===b.key))return null;
  briefs.push({...b,sources} as unknown as TrendResearchBrief);
 }
 return {schemaId:TREND_RESEARCH_SCHEMA_ID,summary:'Researched public trend context',claims:[],limitations:[],trendResearch:briefs};
}
export function validateTrendResearch(output:AiTaskOutput):AiOutputRejection[]{return output.trendResearch?.length?[]:['EMPTY_ANSWER'];}
