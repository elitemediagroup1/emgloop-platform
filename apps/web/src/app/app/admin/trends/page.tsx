import { requireWorkspace } from '../../../../workspaces/guard';
import { ttoMediaRepository } from '../../../../tiktok-business/runtime';
import { LoopPage, PageHead } from '../../_loop-os/record';
import { googleTrendingNow } from '../../../../trends/google-trending';
import { TrendWorkspace } from './workspace';

export const dynamic = 'force-dynamic';

export default async function TrendsPage({ searchParams }: { searchParams: { creator?: string } }) {
  const session = await requireWorkspace('ADMIN');
  const repository = ttoMediaRepository();
  const roster = await repository.roster(session);
  const selected = roster.find(row => row.id === searchParams.creator) ?? roster[0];
  const [snapshot, discovery] = await Promise.all([
    selected ? repository.read(session, selected.id, new Date()) : null,
    googleTrendingNow(),
  ]);
  const videos = snapshot?.report?.videos.slice(0, 25).flatMap(video => video.views === null ? [] :
    [{ id: video.id, caption: video.caption.slice(0, 200), views: video.views }]) ?? [];
  return <LoopPage label="Trend Intelligence">
    <PageHead trail={[{ label: 'Trend Intelligence' }]} title="Trend Intelligence" subtitle="Internal signal review and historical replay" />
    <section className="loop-panel">
      <h2>Google Trending Now · United States</h2>
      <p>Current discovery leads. Search feed entries alone do not validate TikTok momentum.</p>
      {discovery === null ? <p>Google feed unavailable.</p> : discovery.length === 0 ? <p>No topics returned.</p> :
        <ul>{discovery.map(({title, publishedAt}) => <li key={title + publishedAt}>
          <a href={`https://trends.google.com/trends/explore?geo=US&q=${encodeURIComponent(title)}`}>{title}</a> · {publishedAt}
        </li>)}</ul>}
    </section>
    <TrendWorkspace roster={roster.map(({id, displayName}) => ({id, displayName}))} selected={selected?.id}
      observedAt={snapshot?.report && snapshot.lastReadAt ? snapshot.lastReadAt.toISOString() : null} videos={videos} />
  </LoopPage>;
}
