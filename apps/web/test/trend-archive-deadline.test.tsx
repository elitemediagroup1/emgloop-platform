import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withArchiveDeadline } from '../src/trends/archive-deadline';
test('a stalled archive returns the unavailable state instead of hanging page rendering',async()=>{
 const fallback={snapshots:[],error:'unavailable'};
 const result=await withArchiveDeadline(()=>new Promise<never>(()=>{}),fallback,10);
 assert.equal(result,fallback);
});
test('normal archive data passes through and failures remain distinguishable',async()=>{
 assert.deepEqual(await withArchiveDeadline(async()=>({count:139}),{count:0}),{count:139});
 await assert.rejects(withArchiveDeadline(async()=>{throw Error('provider unavailable');},null),/provider unavailable/);
});
