import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectTrends, parseSignals } from '../src/trends/detection';

test('historical detection uses only available observations and requires independent corroboration', () => {
  const early = '2026-12-04T12:00:00Z';
  const late = '2026-12-04T13:00:00Z';
  const released = '2026-12-04T14:00:00Z';
  const common = { topic:'Pizza rolls', market:'US', window:'7d' };
  const series = (source: string, item: string, metric: string, initial: number, latest: number, availableAt: string) => [
    {...common, source, item, metric, value:initial, observedAt:early, availableAt:early},
    {...common, source, item, metric, value:latest, observedAt:late, availableAt},
  ];
  const signals = parseSignals([
    ...series('creator-hub','video','views',120,400,late),
    ...series('creative-center','tag','rank',32,22,late),
    ...series('google-trends','query','search-index',12,20,released),
  ]);
  const at = (stamp:string) => detectTrends(signals,Date.parse(stamp))[0]!;
  assert.equal(at(early).strength,'Unconfirmed');
  assert.equal(at(late).corroborated,false);
  assert.equal(at(released).corroborated,true);
  assert.equal(detectTrends([...signals,...signals],Date.parse(released))[0]!.series[0]!.velocity,280);
});
