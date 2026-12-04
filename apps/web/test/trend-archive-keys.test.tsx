import {test} from 'node:test';import assert from 'node:assert/strict';
import {archiveKeys,intervalKey} from '../src/trends/archive-keys';
test('archive keeps ten-minute observations across hour boundaries and bounds page reads',()=>{
 assert.equal(intervalKey(new Date('2026-12-04T16:19:59Z')),'intervals/2026-12-04T16:10');
 const keys=archiveKeys(new Date('2026-12-04T16:05:00Z'));
 assert.equal(keys.length,36);assert.equal(new Set(keys).size,36);
 assert.ok(keys.includes('intervals/2026-12-04T15:50'));assert.ok(keys.includes('hours/2026-12-03T17'));
});
