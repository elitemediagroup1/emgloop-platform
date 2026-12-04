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
test('USA radar excludes international and unknown geography, including archived snapshots',()=>{
 const rows=parseGoogleFeed(feed,'US',time);const snapshot:PublicSnapshot={version:1,collectedAt:time,runs:[],signals:[...rows,...rows.map(row=>({...row,market:'CA'}))]};
 assert.equal(groupPublicSignals([snapshot],Date.parse(time)-1).length,0);
 assert.equal(groupPublicSignals([snapshot,snapshot],Date.parse(time))[0]?.rows.length,1);
 assert.equal(groupPublicSignals([snapshot],Date.parse(time))[0]?.corroborated,false);
 snapshot.signals.push({...rows[0]!,source:'wikipedia',market:'UNKNOWN'});
 assert.equal(groupPublicSignals([snapshot],Date.parse(time))[0]?.corroborated,false);
 assert.equal(groupPublicSignals([snapshot],Date.parse(time)+3600_000).length,0);
});
test('collector requests only US data and defers rate limits',async()=>{
 const requested: string[]=[];
 const request: typeof fetch=async input=>{requested.push(String(input));return new Response('',{status:429});};
 const snapshot=await collectPublicSignals(new Date(time),request);
 assert.deepEqual(requested,['https://trends.google.com/trending/rss?geo=US']);
 assert.equal(snapshot.signals.length,0);
 assert.deepEqual(snapshot.runs.map(row=>[row.market,row.status]),[['US','rate-limited']]);
});
test('US source retries a server failure once and records a successful observation',async()=>{
 let calls=0;
 const request:typeof fetch=async()=>++calls===1?new Response('',{status:503}):new Response(feed);
 const snapshot=await collectPublicSignals(new Date(time),request);
 assert.equal(calls,2);assert.equal(snapshot.signals.length,1);assert.equal(snapshot.signals[0]?.market,'US');
});
