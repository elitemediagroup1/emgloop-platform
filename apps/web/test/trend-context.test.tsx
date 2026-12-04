import assert from 'node:assert/strict';import {test} from 'node:test';
import {parseGoogleFeed,type PublicSnapshot} from '../src/trends/public-signals';
import {radarPresentation} from '../src/trends/presentation';
const at='2026-12-04T17:00:00Z';
function item(url:string,title='Company announces a new product &amp; launch date') {return `<ht:news_item><ht:news_item_title><![CDATA[${title}]]></ht:news_item_title><ht:news_item_source>Example News</ht:news_item_source><ht:news_item_url>${url}</ht:news_item_url></ht:news_item>`;}
const feed=(body:string)=>`<channel><item><title>Example Company</title><pubDate>Fri, 04 Dec 2026 16:00:00 GMT</pubDate>${body}</item></channel>`;
test('extracts linked news context, decodes text, deduplicates URLs and rejects unsafe links',()=>{
 const [signal]=parseGoogleFeed(feed(item('https://example.com/a')+item('https://example.com/a')+item('javascript:alert(1)')+item('https://user:password@example.com/private')),'US',at);
 assert.equal(signal?.news?.length,1);assert.equal(signal?.news?.[0]?.title,'Company announces a new product & launch date');assert.equal(signal?.news?.[0]?.source,'Example News');
});
test('each topic gets source-grounded context or an explicit unknown reason',()=>{
 const signals=parseGoogleFeed(feed(item('https://example.com/a')),'US',at);
 const snapshot:PublicSnapshot={version:1,collectedAt:at,runs:[],signals};
 const reading=radarPresentation([snapshot],Date.parse(at)).topics[0]!;
 assert.match(reading.summary,/Company announces a new product/);assert.equal(reading.news[0]?.url,'https://example.com/a');
 const missing=radarPresentation([{...snapshot,signals:signals.map(({news,...row})=>row)}],Date.parse(at)).topics[0]!;
 assert.match(missing.summary,/has not been established/);assert.equal(missing.news.length,0);
});
