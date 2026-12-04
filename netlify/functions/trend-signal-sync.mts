import { archivePublicSignals } from '../../apps/web/src/trends/public-archive';
export default async () => { console.info('trend-signal-sync',await archivePublicSignals()); };
export const config = { schedule: '*/10 * * * *' };
