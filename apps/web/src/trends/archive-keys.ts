export const intervalKey=(date:Date)=>`intervals/${new Date(Math.floor(date.getTime()/600_000)*600_000).toISOString().slice(0,16)}`;
export function archiveKeys(date:Date){
 return [...Array.from({length:24},(_,offset)=>`hours/${new Date(date.getTime()-offset*3600_000).toISOString().slice(0,13)}`),
 ...Array.from({length:12},(_,offset)=>intervalKey(new Date(date.getTime()-offset*600_000)))];
}
