import { archiveKeys, intervalKey } from './archive-keys';
import { withArchiveDeadline } from './archive-deadline';
import { TREND_DEPLOY_CONTEXT } from './deploy-context';
import { getStore } from '@netlify/blobs';
import { collectPublicSignals, type PublicSnapshot } from './public-signals';

function archive() {
  // Production is shared across deploys. Previews get an isolated, read-only empty store.
  const context=TREND_DEPLOY_CONTEXT;
  if(context!=='production')throw Error('TREND_ARCHIVE_PREVIEW_DISABLED');
  return getStore({name:'external-trends-public-v1',consistency:'strong',
    // Bypass Next's fetch cache: the archive is already durable and the dashboard caches its result.
    fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:AbortSignal.timeout(4000)}),
  });
}
export async function archivePublicSignals(now = new Date()) {
  if(TREND_DEPLOY_CONTEXT!=='production')return {status:'disabled-outside-production'};
  const store=archive();
  const snapshot=await collectPublicSignals(now);
  if(snapshot.runs.every(run=>run.status!=='ok')) {
    await store.setJSON('health',snapshot.runs);
    return {status:'sources-unavailable'};
  }
  const hour=now.toISOString().slice(0,13);
  await store.setJSON(`hours/${hour}`,snapshot,{onlyIfNew:true});
  await store.setJSON(intervalKey(now),snapshot,{onlyIfNew:true});
  await store.setJSON('latest',snapshot);
  await store.setJSON('health',snapshot.runs);
  // Bounded retention: delete the oldest hourly archive as the clock advances.
  const expired=new Date(now.getTime()-30*86400_000).toISOString().slice(0,13);
  await store.delete(`hours/${expired}`);
  await store.delete(intervalKey(new Date(now.getTime()-30*86400_000)));
  return {status:'collected',count:snapshot.signals.length,sources:snapshot.runs};
}
type ArchiveRead = {snapshots:PublicSnapshot[]; error:string|null};
let cached: {expires:number; value:ArchiveRead}|null=null;
let pending: Promise<ArchiveRead>|null=null;
export async function readPublicArchive(now = new Date()): Promise<ArchiveRead> {
  if(cached && cached.expires>now.getTime())return cached.value;
  if(pending)return pending;
  pending=withArchiveDeadline(()=>readArchive(now),{snapshots:[],error:'Trend archive temporarily unavailable. Automatic collection continues; try again shortly.'} as ArchiveRead).then(value=>{cached={expires:Date.now()+(value.error?15_000:300_000),value};return value;}).finally(()=>{pending=null;});
  return pending;
}
async function readArchive(now:Date): Promise<ArchiveRead> {
  try {
    const store=archive();
    const latest=await store.get('latest',{type:'json'}) as PublicSnapshot|null;
    if(!latest)return {snapshots:[],error:'Awaiting the first scheduled collection.'};
    // Hourly history plus two hours of ten-minute samples; bounded to 36 keys.
    const history=await Promise.all(archiveKeys(now).map(key=>store.get(key,{type:'json'}) as Promise<PublicSnapshot|null>));
    const health=await store.get('health',{type:'json'}) as PublicSnapshot['runs']|null;
    if(health)latest.runs=health;
    return {snapshots:[...history.filter((row):row is PublicSnapshot=>row!==null),latest],error:null};
  } catch {console.warn('trend-archive-read-unavailable');return {snapshots:[],error:'Trend archive temporarily unavailable. Automatic collection continues; try again shortly.'};}
}
