import { unstable_cache } from 'next/cache';
import { requireWorkspace } from '../../../../workspaces/guard';
import { LoopPage, PageHead } from '../../_loop-os/record';
import { readPublicArchive } from '../../../../trends/public-archive';
import { AutomatedTrends } from '../../trends/dashboard';
export const dynamic='force-dynamic';
export default async function TrendsPage() {
  await requireWorkspace('EMPLOYEE');
  const data=await unstable_cache(()=>readPublicArchive(),['external-trend-archive-v1'],{revalidate:300})();
  return <LoopPage label="Trend Intelligence"><PageHead trail={[{label:'Trend Intelligence'}]} title="Trend Intelligence" subtitle="External opportunity discovery for EMG employees"/>
    <AutomatedTrends snapshots={data.snapshots} error={data.error} audience={null}/>
  </LoopPage>;
}
