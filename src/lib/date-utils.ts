const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function getCurrentMonthLabel(date = new Date()): string {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export function getTodayIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getMonthOptions(extraMonths: string[] = []): string[] {
  const now = new Date();
  const set = new Set<string>();

  for (let offset = -6; offset <= 12; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    set.add(`${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`);
  }

  for (const m of extraMonths) {
    const trimmed = m.trim();
    if (trimmed) set.add(trimmed);
  }

  return Array.from(set);
}

export function normalizeDateForInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return getTodayIsoDate(parsed);
  }
  return "";
}
