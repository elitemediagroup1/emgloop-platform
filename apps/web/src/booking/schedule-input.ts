export function intervals(value: string) {
  if (!value.trim()) return [];
  const result = value.split(',').map((entry) => {
    const match = /^(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})$/.exec(entry.trim());
    if (!match) throw new Error('Use 24-hour time ranges such as 09:00-13:00.');
    const [, sh, sm, eh, em] = match.map(Number);
    const startMinute = sh! * 60 + sm!;
    const endMinute = eh! * 60 + em!;
    if (sm! > 59 || em! > 59 || endMinute > 1440 || startMinute >= endMinute) {
      throw new Error('Enter a valid time range.');
    }
    return { startMinute, endMinute };
  }).sort((a, b) => a.startMinute - b.startMinute);
  if (result.some((item, index) => index > 0 && result[index - 1]!.endMinute > item.startMinute)) {
    throw new Error('Working hours cannot overlap.');
  }
  return result;
}

export function parseDateOverrides(value: string) {
  const entries = new Map<string, ReturnType<typeof intervals>>();
  for (const [index, raw] of value.split('\n').entries()) {
    const line = raw.trim();
    if (!line) continue;
    const match = /^(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})(?:\s+(.*))?$/.exec(line);
    if (!match) throw new Error(`Date overrides, line ${index + 1}. Use YYYY-MM-DD or M/D/YYYY.`);
    let date = match[1]!;
    if (date.includes('/')) {
      const [month, day, year] = date.split('/') as [string, string, string];
      date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    const instant = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(+instant) || instant.toISOString().slice(0, 10) !== date) {
      throw new Error(`Date overrides, line ${index + 1}. Enter a valid date.`);
    }
    if (entries.has(date)) throw new Error(`Date overrides, line ${index + 1}. List each date once.`);
    try {
      entries.set(date, intervals((match[2] ?? '').replace(/[–—]/g, '-')));
    } catch (error) {
      throw new Error(`Date overrides, line ${index + 1}. ${(error as Error).message}`);
    }
  }
  return Object.fromEntries(entries);
}
