// Writes deadlines.ics from the booking list in trip.js. Run: node make-ics.js
global.window = {};
require("./trip.js");
const T = window.TRIP, z = s => s.replace(/-/g, ""), e = s => s.replace(/[\\,;]/g, "\\$&");
const next = s => new Date(Date.parse(s) + 864e5).toISOString().slice(0, 10);
const fold = l => { let o = "", n = 0; for (const c of l) { const b = Buffer.byteLength(c); if (n + b > 73) { o += "\r\n "; n = 1; } o += c; n += b; } return o; };
const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Japan trip//EN", "CALSCALE:GREGORIAN"];
for (const b of T.book) out.push("BEGIN:VEVENT", `UID:${b.id}@japan-trip`, `DTSTAMP:${z(T.updated)}T000000Z`, `DTSTART;VALUE=DATE:${z(b.by)}`, `DTEND;VALUE=DATE:${z(next(b.by))}`,
  `SUMMARY:${e("Japan: " + b.what)}`, `DESCRIPTION:${e(b.note)}`, "TRANSP:TRANSPARENT",
  ...["-P7D", "PT9H"].flatMap(t => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${e("Japan: " + b.what)}`, `TRIGGER:${t}`, "END:VALARM"]), "END:VEVENT");
out.push("END:VCALENDAR");
require("fs").writeFileSync(__dirname + "/deadlines.ics", out.map(fold).join("\r\n") + "\r\n");
