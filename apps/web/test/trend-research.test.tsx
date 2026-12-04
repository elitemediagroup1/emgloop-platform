import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AI_TASK_TREND_RESEARCH,AI_TASK_MEETING_SUMMARY,parseTrendResearch,trendResearchTools,TREND_RESEARCH_SCHEMA_ID,aiCostMicros} from '@emgloop/shared';
import {OpenAiAdapter} from '@emgloop/providers/src/ai/adapters/openai.adapter';
import {AI_ROUTING_POLICY} from '@emgloop/providers';
const brief={key:'company:US',whatHappened:'The company announced a product.',likelyTrigger:'Coverage of the announcement may explain increased attention.',uncertainty:'Search causation has not been established.',confidence:'MEDIUM',sources:[{title:'Company announcement',url:'https://example.com/announcement'}]};
const value={schemaId:TREND_RESEARCH_SCHEMA_ID,briefs:[brief],verifiedSources:['https://example.com/announcement']};
test('research requires actual retrieved sources and rejects hallucinated links, duplicates and malformed briefs',()=>{
 assert.equal(parseTrendResearch(value)?.trendResearch?.[0]?.key,brief.key);
 assert.equal(parseTrendResearch({...value,verifiedSources:[]}),null);
 assert.equal(parseTrendResearch({...value,briefs:[brief,brief]}),null);
 assert.equal(parseTrendResearch({...value,briefs:[{...brief,confidence:'HIGH'}]}),null);
 assert.equal(parseTrendResearch({...value,briefs:[{...brief,sources:[{title:'Unsafe',url:'javascript:alert(1)'}]}]}),null);
});
test('only the public research task obtains a web tool; private tasks stay tool-free',()=>{
 assert.equal(trendResearchTools(AI_TASK_TREND_RESEARCH).length,1);
 assert.deepEqual(trendResearchTools(AI_TASK_MEETING_SUMMARY),[]);
 assert.deepEqual(trendResearchTools({...AI_TASK_TREND_RESEARCH,taskId:'meeting.summary'}),[]);
});
test('search fee is reserved and reconciled with token costs, without raising other tasks costs',()=>{
 const price=AI_ROUTING_POLICY.tasks['trend.research']!.primary.pricing!;
 assert.equal(aiCostMicros(price,{inputTokens:100,outputTokens:20}),40200);
 assert.equal(aiCostMicros({...price,fixedCallMicros:undefined},{inputTokens:100,outputTokens:20}),200);
});
test('adapter caps hosted search, forces retrieval and takes source provenance from the provider response',async()=>{
 let body:Record<string,unknown>={};
 const adapter=new OpenAiAdapter({capabilities:()=>({providerId:'openai',modelId:'test',structuredOutput:'NATIVE_JSON_SCHEMA',tools:true,streaming:false,contextWindowTokens:100000,maxOutputTokens:10000,promptCaching:false,dataHandling:'UNCONFIRMED',region:null}),client:{responses:{create:async(b)=>{body=b;return {status:'completed',output_text:JSON.stringify({schemaId:TREND_RESEARCH_SCHEMA_ID,briefs:[brief],verifiedSources:['https://invented.test']}),output:[{type:'web_search_call',action:{sources:[{url:'https://example.com/announcement'}]}}],usage:{input_tokens:100,output_tokens:20}};}}}});
 const result=await adapter.invoke({invocationId:'test',model:{providerId:'openai',modelId:'test'},instructions:'Research only public evidence',input:[],tools:trendResearchTools(AI_TASK_TREND_RESEARCH),output:{kind:'JSON_SCHEMA',schemaId:TREND_RESEARCH_SCHEMA_ID,schema:{},strict:true},limits:{maxOutputTokens:4000,timeoutMs:35000},reasoningEffort:'low'},new AbortController().signal);
 assert.equal(body.max_tool_calls,4);assert.equal(body.store,false);assert.deepEqual(body.tool_choice,{type:'web_search'});
 assert.deepEqual((result.output.json as {verifiedSources:string[]}).verifiedSources,['https://example.com/announcement']);
 assert.ok(parseTrendResearch(result.output.json));
});
