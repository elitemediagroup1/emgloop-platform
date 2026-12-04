'use client';

import { useState, type FormEvent } from 'react';
import { detectTrends, parseSignals, type Signal } from '../../../../trends/detection';

export function TrendWorkspace({ roster, selected, observedAt, videos }: {
  roster: { id: string; displayName: string }[];
  selected?: string;
  observedAt: string | null;
  videos: { id: string; caption: string; views: number }[];
}) {
  const [raw, setRaw] = useState('[]');
  const [topic, setTopic] = useState('');
  const [video, setVideo] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<ReturnType<typeof detectTrends> | null>(null);

  function appendSnapshot() {
    try {
      const item = videos.find(row => row.id === video);
      if (!item || !topic.trim() || !observedAt) throw Error('Choose a video and enter a topic.');
      const signal: Signal = {
        source: 'creator-hub', item: item.id, topic, market: 'UNKNOWN', metric: 'views', window: 'lifetime',
        value: item.views, observedAt, availableAt: observedAt,
      };
      setRaw(JSON.stringify(parseSignals([...parseSignals(JSON.parse(raw)), signal]), null, 2));
      setError('');
    } catch (e) { setError((e as Error).message); }
  }

  function score(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const clock = String(new FormData(e.currentTarget).get('asOf') ?? '').trim();
      if (clock && !/(?:Z|[+-]\d{2}:\d{2})$/.test(clock)) throw Error('Replay time must include a time zone, such as Z.');
      setResult(detectTrends(parseSignals(JSON.parse(raw)), clock ? Date.parse(clock) : Date.now()));
      setError('');
    } catch (e) { setResult(null); setError((e as Error).message); }
  }

  return <>
    <section className="loop-panel">
      <h2>Creator Hub TikTok snapshot</h2>
      <form action="/app/admin/trends">
        <label>Creator <select name="creator" defaultValue={selected}>{roster.map(row =>
          <option key={row.id} value={row.id}>{row.displayName}</option>)}</select></label>
        <button className="loop-btn" type="submit">Load creator</button>
      </form>
      {observedAt ? <p>Captured {observedAt}</p> : <p>No recent authorized TikTok One snapshot for this creator.</p>}
      {videos.length > 0 && <div>
        <label>Video <select value={video} onChange={e => setVideo(e.target.value)}>
          <option value="">Choose a video</option>
          {videos.map(row => <option key={row.id} value={row.id}>{row.caption || row.id} · {row.views.toLocaleString()} views</option>)}
        </select></label>
        <label>Topic <input value={topic} onChange={e => setTopic(e.target.value)} maxLength={200} /></label>
        <button className="loop-btn" type="button" onClick={appendSnapshot}>Add observation</button>
      </div>}
    </section>
    <section className="loop-panel">
      <h2>External observations and replay</h2>
      <p>Paste dated observations from Creative Center or Google Trends. Use the same topic, market and comparable metric window across snapshots. A Creator Hub observation uses unknown geography.</p>
      <details><summary>Observation format</summary><pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify([{
        source:'creative-center', item:'example', topic:'example topic', market:'US', metric:'rank',
        window:'7d', value:25, observedAt:'2026-12-04T12:00:00Z', availableAt:'2026-12-04T12:05:00Z',
      }],null,2)}</pre></details>
      <form onSubmit={score}>
        <label>Observations JSON <textarea value={raw} onChange={e => setRaw(e.target.value)} rows={10} style={{display:'block',width:'100%'}} /></label>
        <p><label>Replay time <input name="asOf" placeholder="Current time if blank" /></label></p>
        <button className="loop-btn loop-btn--primary">Score observations</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result?.length === 0 && <p>No observations were available at that time.</p>}
      {result?.map(trend => <article key={JSON.stringify([trend.topic,trend.market])}>
        <h3>{trend.topic} · {trend.market}</h3>
        <p>{trend.strength} · {trend.corroborated ? 'TikTok and search corroborated' : 'Watch for corroboration'}</p>
        <ul>{trend.series.map(({last, velocity, acceleration}) =>
          <li key={JSON.stringify([last.source,last.item,last.metric,last.window])}>
            {last.source} · {last.metric} {last.value} · {last.observedAt}
            {velocity !== null && ` · ${velocity.toFixed(1)} favorable units/hour`}
            {acceleration !== null && ` · acceleration ${acceleration.toFixed(1)}`}
          </li>)}</ul>
      </article>)}
    </section>
  </>;
}
