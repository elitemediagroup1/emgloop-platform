import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { radarPresentation, searchBucket } from '../src/trends/presentation';
import { LineChart, DonutChart } from '../src/app/app/trends/charts';
import type { PublicSnapshot } from '../src/trends/public-signals';
const at='2026-12-04T15:00:00Z';
function snapshot(time:string,topic:string,volume:string|null,market='US'):PublicSnapshot{return {version:1,collectedAt:time,runs:[],signals:[{topic,source:'google-trends',market,rank:1,volume,observedAt:time,publishedAt:time,url:'https://trends.google.com/'}]};}
test('bucket parser preserves missing data and supports provider lower-bound units',()=>{
 assert.equal(searchBucket('1,000+'),1000);assert.equal(searchBucket('2.5K+'),2500);assert.equal(searchBucket('1M+'),1000000);
 for(const value of [null,'unknown','500','500 daily views','-5+'])assert.equal(searchBucket(value),null);
});
test('readiness counts independent timestamps, excludes international/future data and orders reported buckets',()=>{
 const first=snapshot('2026-12-04T14:30:00Z','Cooking','500+');
 const report=radarPresentation([first,first,snapshot(at,'Cooking','1000+'),snapshot(at,'Fishing',null),snapshot(at,'Foreign','1000000+','GB'),snapshot('2026-12-04T16:00:00Z','Future','10000+')],Date.parse(at));
 assert.equal(report.topics.length,2);assert.equal(report.withHistory,1);assert.equal(report.withoutHistory,1);assert.equal(report.topics[0]?.title,'Cooking');assert.equal(report.topics[0]?.samples.length,2);
});
test('graphs explain their units and never substitute a single point with a fabricated line',()=>{
 assert.match(renderToStaticMarkup(<LineChart points={[{time:at,value:500}]} label="Cooking"/>),/History is building/);
 const line=renderToStaticMarkup(<LineChart points={[{time:'2026-12-04T14:30:00Z',value:500},{time:at,value:1000}]} label="Cooking"/>);
 assert.match(line,/Eastern Time/);assert.match(line,/not exact counts/);assert.match(line,/1,000 minimum reported searches/);
 const donut=renderToStaticMarkup(<DonutChart label="US topics" center="2" segments={[{label:'Repeated',value:1,color:'#123456'},{label:'New',value:1,color:'#abcdef'}]}/>);
 assert.match(donut,/Repeated: 1/);assert.match(donut,/New: 1/);
});
