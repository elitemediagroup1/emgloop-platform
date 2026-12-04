import {timingSafeEqual} from 'crypto';
import {repositories} from '@emgloop/database';
import {getSession} from '../../../../auth/auth';
import {resolveWorkspaceRole} from '../../../../workspaces/role-router';
import {readTrendResearch,researchTrendBatch,sweepTrendResearch} from '../../../../trends/research';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export const maxDuration=60;
const headers={'Cache-Control':'private, no-store'};
async function staff(){const s=await getSession();if(!s||!['ADMIN','EMPLOYEE'].includes(resolveWorkspaceRole(s)))return null;const p={organizationId:s.organizationId,userId:s.userId};return await repositories.iam.can({...p,resource:'employeeIntelligence',action:'view'})?p:null;}
export async function GET(){const p=await staff();if(!p)return Response.json({error:'Unauthorized'},{status:401,headers});return Response.json(await readTrendResearch(p),{headers});}
export async function POST(request:Request){
 const secret=process.env.TREND_RESEARCH_CRON_SECRET;
 const auth=request.headers.get('authorization')??'';
 const supplied=Buffer.from(auth.slice(7));const expected=Buffer.from(secret??'');
 if(secret&&auth.startsWith('Bearer ')&&supplied.length===expected.length&&timingSafeEqual(supplied,expected)) {
  try{return Response.json(await sweepTrendResearch(),{headers});}catch{return Response.json({status:'Research temporarily unavailable'},{status:503,headers});}
 }
 // Session requests are same-origin only; a cross-site form must not spend the research budget.
 if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Invalid origin'},{status:403,headers});
 const p=await staff();if(!p)return Response.json({error:'Unauthorized'},{status:401,headers});
 try{return Response.json(await researchTrendBatch(p),{headers});}catch{return Response.json({briefs:[],status:'Research temporarily unavailable'},{status:503,headers});}
}
