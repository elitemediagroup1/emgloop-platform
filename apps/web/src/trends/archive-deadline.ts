// Bound the entire read, including provider retries and response-body stalls.
export async function withArchiveDeadline<T>(load: () => Promise<T>, fallback: T, milliseconds = 10_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([load(), new Promise<T>(resolve => {timer=setTimeout(()=>resolve(fallback),milliseconds);})]);
  } finally {if(timer)clearTimeout(timer);}
}
