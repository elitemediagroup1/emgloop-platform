import { requireWorkspace } from '../../../../workspaces/guard';
import { ttoMediaRepository } from '../../../../tiktok-business/runtime';
import { LoopPage, PageHead } from '../../_loop-os/record';
import { readPublicArchive } from '../../../../trends/public-archive';
import { AutomatedTrends } from '../../trends/dashboard';
import { TrendWorkspace } from './workspace';

export const dynamic = 'force-dynamic';

export default async function TrendsPage({ searchParams }: { searchParams: { creator?: string } }) {
  const session = await requireWorkspace('ADMIN');
  const repository = ttoMediaRepository();
  const roster = await repository.roster(session);
  const selected = roster.find(row => row.id === searchParams.creator) ?? roster[0];
  const [snapshot, discovery] = await Promise.all([
    selected ? repository.read(session, selected.id, new Date()) : null,
    readPublicArchive(),
  ]);
  const videos = snapshot?.report?.videos.slice(0, 25).flatMap(video => video.views === null ? [] :
    [{ id: video.id, caption: video.caption.slice(0, 200), views: video.views }]) ?? [];
  return <LoopPage label="Trend Intelligence">
    <PageHead trail={[{ label: 'Trend Intelligence' }]} title="Trend Intelligence" subtitle="USA opportunity radar · search signals and creator context" />
    <AutomatedTrends snapshots={discovery.snapshots} error={discovery.error} audience={snapshot?.report?.audience?.reached ?? null} creatorName={selected?.displayName}/>
    <details className="loop-panel"><summary>Advanced tools · creator snapshots and historical replay</summary>
    <TrendWorkspace roster={roster.map(({id, displayName}) => ({id, displayName}))} selected={selected?.id}
      observedAt={snapshot?.report && snapshot.lastReadAt ? snapshot.lastReadAt.toISOString() : null} videos={videos} />
    </details>
  </LoopPage>;
}
