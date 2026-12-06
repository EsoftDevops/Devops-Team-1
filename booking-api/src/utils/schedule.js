// The studio's simple, mock timetable.
// Every service runs at these times. Sunday is closed.
// (0 = Sunday, 1 = Monday ... 6 = Saturday - the JavaScript convention)
const WEEKDAY_SLOTS = ['07:00', '09:00', '17:30', '18:45'];
const SATURDAY_SLOTS = ['07:00', '09:00'];

const MAX_DAYS_AHEAD = 30; // customers can book up to 30 days in advance

function slotsForDate(dateString) {
  const day = dayOfWeek(dateString);
  if (day === 0) return [];              // Sunday - closed
  if (day === 6) return SATURDAY_SLOTS;  // Saturday
  return WEEKDAY_SLOTS;                  // Monday to Friday
}

// "2026-12-15" -> 0..6. Uses UTC so the server's own time zone cannot shift the day.
function dayOfWeek(dateString) {
  return new Date(`${dateString}T00:00:00Z`).getUTCDay();
}

// Today's date and time in the studio's time zone, e.g. { date: "2026-12-06", time: "14:40" }
function studioNow(timeZone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

// Whole days from date a to date b (both "YYYY-MM-DD")
function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

module.exports = { WEEKDAY_SLOTS, SATURDAY_SLOTS, MAX_DAYS_AHEAD, slotsForDate, dayOfWeek, studioNow, daysBetween };
