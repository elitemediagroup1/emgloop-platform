import { requireWorkspace } from '../../../../workspaces/guard';
import { ttoMediaRepository } from '../../../../tiktok-business/runtime';
import { LoopPage, PageHead } from '../../_loop-os/record';
import { unstable_cache } from 'next/cache';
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
    unstable_cache(()=>readPublicArchive(),['external-trend-archive-v1'],{revalidate:300})(),
  ]);
  const videos = snapshot?.report?.videos.slice(0, 25).flatMap(video => video.views === null ? [] :
    [{ id: video.id, caption: video.caption.slice(0, 200), views: video.views }]) ?? [];
  return <LoopPage label="Trend Intelligence">
    <PageHead trail={[{ label: 'Trend Intelligence' }]} title="Trend Intelligence" subtitle="Automated discovery, audience context and historical replay" />
    <AutomatedTrends snapshots={discovery.snapshots} error={discovery.error} audience={snapshot?.report?.audience?.reached ?? null} creatorName={selected?.displayName}/>
    <TrendWorkspace roster={roster.map(({id, displayName}) => ({id, displayName}))} selected={selected?.id}
      observedAt={snapshot?.report && snapshot.lastReadAt ? snapshot.lastReadAt.toISOString() : null} videos={videos} />
  </LoopPage>;
}
