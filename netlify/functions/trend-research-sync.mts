// Netlify invokes scheduled functions only on the production deploy.
export default async()=>{
 const secret=process.env.TREND_RESEARCH_CRON_SECRET;
 if(!secret)return;
 const response=await fetch('https://app.emgloop.com/api/trends/research',{method:'POST',headers:{authorization:`Bearer ${secret}`},signal:AbortSignal.timeout(55_000)});
 if(!response.ok)throw Error('TREND_RESEARCH_UNAVAILABLE');
};
export const config={schedule:'*/10 * * * *'};
