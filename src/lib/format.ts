// Display formatting shared by player screens, in the prototype's wording.

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Sat 10 Oct, 10:00am", in the device's local time. */
export function formatQuestDate(iso: string): string {
  const date = new Date(iso);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const hour12 = hours % 12 || 12;
  const meridiem = hours < 12 ? "am" : "pm";
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}, ${hour12}:${minutes}${meridiem}`;
}

/** "Sat 10 Oct": the day only, for "Check-in opens on …". */
export function formatQuestDay(iso: string): string {
  const date = new Date(iso);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** One star per level, capped at five with a "+" beyond. */
export function levelStars(level: number): string {
  return "★".repeat(Math.min(level, 5)) + (level > 5 ? "+" : "");
}

/** Thousands separators: 1280 → "1,280". */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-NG");
}
