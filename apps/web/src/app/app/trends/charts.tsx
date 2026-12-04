'use client';
export type ChartPoint={time:string;value:number};
export const compact=(value:number)=>new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(value);
export const localTime=(time:string)=>new Date(time).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
export function LineChart({points,label}:{points:ChartPoint[];label:string}) {
  if(points.length<2)return <div className="radar-chart-empty"><strong>History is building</strong><p>Loop needs a second measured observation to draw this chart.</p></div>;
  const sorted=[...points].sort((a,b)=>a.time.localeCompare(b.time));
  const start=Date.parse(sorted[0]!.time),end=Date.parse(sorted.at(-1)!.time);
  const max=Math.max(1,...sorted.map(row=>row.value))*1.1;
  const coordinates=sorted.map(row=>[62+(Date.parse(row.time)-start)/Math.max(1,end-start)*650,205-row.value/max*170]);
  const path=coordinates.map(([x,y],i)=>`${i?'L':'M'}${x},${y}`).join(' ');
  return <figure className="radar-line"><svg viewBox="0 0 760 250" role="img" aria-label={label}>
    <title>{label}</title>{[0,.5,1].map(f=><g key={f}><line x1="62" x2="712" y1={205-f*170} y2={205-f*170} stroke="#e2e9ef"/><text x="8" y={209-f*170} fontSize="12" fill="#64748b">{compact(max*f)}</text></g>)}
    <path d={`${path} L712,205 L62,205 Z`} fill="#e4f2f0"/><path d={path} fill="none" stroke="#236d68" strokeWidth="3"/>
    {coordinates.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="4" fill="#236d68"><title>{`${localTime(sorted[i]!.time)} · ${sorted[i]!.value.toLocaleString()} minimum reported searches`}</title></circle>)}
    <text x="62" y="238" fontSize="12" fill="#64748b">{localTime(sorted[0]!.time)}</text><text x="650" y="238" fontSize="12" fill="#64748b">{localTime(sorted.at(-1)!.time)}</text>
  </svg><figcaption>Eastern Time · Approximate search-bucket lower bounds, not exact counts or a measured growth rate.</figcaption></figure>;
}
export function DonutChart({segments,label,center}:{segments:{label:string;value:number;color:string}[];label:string;center:string}) {
 const total=segments.reduce((n,row)=>n+row.value,0);let offset=0;
 return <div className="radar-donut-wrap"><svg viewBox="0 0 180 180" role="img" aria-label={label}><title>{label}</title><circle cx="90" cy="90" r="65" fill="none" stroke="#edf2f5" strokeWidth="22"/>
 {segments.map(row=>{const fraction=total?row.value/total:0;const start=offset;offset+=fraction;return <circle key={row.label} cx="90" cy="90" r="65" pathLength="100" fill="none" stroke={row.color} strokeWidth="22" strokeDasharray={`${fraction*100} ${100-fraction*100}`} strokeDashoffset={-start*100} transform="rotate(-90 90 90)"><title>{`${row.label}: ${row.value}`}</title></circle>;})}
 <text x="90" y="88" textAnchor="middle" fontSize="29" fontWeight="700" fill="#1b3049">{center}</text><text x="90" y="109" textAnchor="middle" fontSize="11" fill="#64748b">{label}</text></svg>
 <ul>{segments.map(row=><li key={row.label}><i style={{background:row.color}}/><span>{row.label}</span><strong>{Number(row.value.toFixed(1))}</strong></li>)}</ul></div>;
}
export function BarChart({rows}:{rows:{label:string;value:number;display:string}[]}) {
 const max=Math.max(1,...rows.map(row=>row.value));return <div className="radar-bars" role="img" aria-label="Reported US search buckets by topic">{rows.map(row=><div key={row.label}><div><span>{row.label}</span><strong>{row.display}</strong></div><div className="radar-bar-track"><div style={{width:`${Math.max(1,row.value/max*100)}%`}}/></div></div>)}</div>;
}
