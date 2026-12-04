import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectPublicSignals, groupPublicSignals, parseGoogleFeed, type PublicSnapshot } from '../src/trends/public-signals';
const time='2026-12-04T12:00:00.000Z';
const feed='<channel><item><title>Food &amp; drink</title><pubDate>Fri, 04 Dec 2026 11:00:00 GMT</pubDate><ht:approx_traffic>500+</ht:approx_traffic></item></channel>';
test('retains source volume buckets without inventing precise search metrics',()=>{
 const [row]=parseGoogleFeed(feed,'US',time);assert.equal(row?.volume,'500+');assert.equal(row?.topic,'Food & drink');assert.equal(row?.market,'US');
 assert.deepEqual(parseGoogleFeed(feed.replace('11:00','13:00'),'US',time),[]);
 assert.throws(()=>parseGoogleFeed('not XML','US',time));
});
test('regional duplication is not independent source corroboration; replay excludes future availability',()=>{
 const rows=parseGoogleFeed(feed,'US',time);const snapshot:PublicSnapshot={version:1,collectedAt:time,runs:[],signals:[...rows,...rows.map(row=>({...row,market:'CA'}))]};
 assert.equal(groupPublicSignals([snapshot],Date.parse(time)-1).length,0);
 assert.equal(groupPublicSignals([snapshot,snapshot],Date.parse(time))[0]?.rows.length,2);
 assert.equal(groupPublicSignals([snapshot],Date.parse(time))[0]?.corroborated,false);
 snapshot.signals.push({...rows[0]!,source:'wikipedia',market:'UNKNOWN'});
 assert.equal(groupPublicSignals([snapshot],Date.parse(time))[0]?.corroborated,true);
 assert.equal(groupPublicSignals([snapshot],Date.parse(time)+3600_000).length,0);
});
test('source failures are isolated and rate limiting defers instead of hammering providers',async()=>{
 let count=0;
 const request: typeof fetch=async input=>{
  count++;
  if(String(input).includes('geo=US'))return new Response(feed);
  if(String(input).includes('geo=CA'))throw Error('offline');
  return new Response('',{status:429});
 };
 const snapshot=await collectPublicSignals(new Date(time),request);
 assert.equal(count,6);assert.equal(snapshot.signals.length,1);assert.equal(snapshot.runs.filter(row=>row.status==='rate-limited').length,4);
 assert.equal(snapshot.runs.find(row=>row.market==='CA')?.status,'unavailable');
});
