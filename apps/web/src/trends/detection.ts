export type Signal = {
  source: 'creator-hub' | 'creative-center' | 'google-trends' | 'news';
  item: string;
  topic: string;
  market: string;
  metric: 'views' | 'rank' | 'search-index' | 'event';
  window: string;
  value: number;
  observedAt: string;
  availableAt: string;
};

export function parseSignals(value: unknown): Signal[] {
  if (!Array.isArray(value) || value.length > 2000) throw Error('Provide an array of up to 2,000 observations.');
  return value.map((row, i) => {
    if (!row || !['creator-hub', 'creative-center', 'google-trends', 'news'].includes(row.source) ||
      !['views', 'rank', 'search-index', 'event'].includes(row.metric) ||
      ![row.item, row.topic, row.market, row.window].every(v => typeof v === 'string' && v.trim() && v.length <= 200) ||
      ![row.observedAt, row.availableAt].every(v => typeof v === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(v) && Number.isFinite(Date.parse(v))) ||
      Date.parse(row.availableAt) < Date.parse(row.observedAt) || !Number.isFinite(row.value) || row.value < 0 ||
      (row.metric === 'rank' && row.value < 1)) throw Error(`Invalid observation ${i + 1}.`);
    const { source, item, topic, market, metric, window, value, observedAt, availableAt } = row;
    return { source, item, topic: topic.trim().toLowerCase(), market: market.trim().toUpperCase(), metric, window,
      value, observedAt: new Date(observedAt).toISOString(), availableAt: new Date(availableAt).toISOString() };
  });
}

const hour = 3_600_000;
export function detectTrends(signals: Signal[], asOf: number) {
  if (!Number.isFinite(asOf)) throw Error('Enter a valid replay timestamp.');
  const groups = new Map<string, Map<string, Signal[]>>();
  for (const signal of [...signals].sort((a, b) => a.availableAt.localeCompare(b.availableAt))) {
    if (Date.parse(signal.availableAt) > asOf) continue;
    const cluster = JSON.stringify([signal.topic, signal.market]);
    const seriesKey = JSON.stringify([signal.source, signal.item, signal.metric, signal.window]);
    const series = groups.get(cluster) ?? new Map<string, Signal[]>();
    groups.set(cluster, series);
    const rows = series.get(seriesKey) ?? [];
    if (!rows.some(row => row.observedAt === signal.observedAt)) rows.push(signal);
    series.set(seriesKey, rows);
  }
  return [...groups.values()].map(group => {
    const series = [...group.values()].map(rows => {
      const [last, previous, earlier] = rows.sort((a, b) => b.observedAt.localeCompare(a.observedAt));
      const speed = (a: Signal, b: Signal) => (b.value - a.value) * (b.metric === 'rank' ? -1 : 1) /
        ((Date.parse(b.observedAt) - Date.parse(a.observedAt)) / hour);
      const velocity = previous ? speed(previous, last!) : null;
      const acceleration = earlier && previous && velocity !== null ? (velocity - speed(earlier, previous)) /
        ((Date.parse(last!.observedAt) - Date.parse(earlier.observedAt)) / (2 * hour)) : null;
      const rising = velocity !== null && velocity > 0 && asOf - Date.parse(last!.observedAt) <= 6 * hour &&
        asOf - Date.parse(previous!.observedAt) <= 24 * hour &&
        previous!.value >= (last!.metric === 'views' ? 100 : 1) && last!.metric !== 'event' && last!.source !== 'news';
      return { last: last!, velocity, acceleration, rising };
    });
    const rising = series.filter(s => s.rising);
    const tiktok = rising.some(s => s.last.source === 'creator-hub' || s.last.source === 'creative-center');
    const search = rising.some(s => s.last.source === 'google-trends');
    return { topic: series[0]!.last.topic, market: series[0]!.last.market, series,
      strength: rising.length ? (rising.some(s => (s.acceleration ?? 0) > 0) ? 'Accelerating' : 'Rising') : 'Unconfirmed',
      corroborated: tiktok && search };
  });
}
