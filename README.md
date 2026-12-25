# Japan trip app

A small website that installs to a phone's home screen and works offline.

- **To update the plan:** edit `trip.js` and raise `version` at the top. Phones pick it up the next time the app opens online, or show "New version ready".
- `app.js` is the behaviour, `style.css` the look, `sw.js` the offline copy.
- The translator in Speak uses MyMemory (free, no key). Typed or spoken words go there.
- This is public. Never add names, confirmation numbers, passport details or card details.
- After changing `book` in `trip.js`, run `node make-ics.js` to refresh `deadlines.ics`, the calendar file.
