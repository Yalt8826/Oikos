# ADR-003 — The phone app is a real app: Capacitor instead of a TWA

**Status:** Accepted · **Date:** 2026-12-23 · Replaces the "Phone" part of ADR-001

## Context
The first phone app was a Trusted Web Activity: an APK that opens the website inside Chrome. It
worked, but Yashas wants an app, not a website: it needed Chrome, and it could not open without a
connection until a service worker existed.

## Decision
- **The screens are inside the APK**, built from the same `client/` code and drawn by Android's own
  web engine through Capacitor. Chrome is not involved. The native project is `client/android/`.
- **The server only supplies data to the phone**, at `https://oikos.yalt8826.com/api`. The same
  address still serves the same screens to a PC browser.
- **Login on the phone is a token** kept in the app and sent with each request. A PC browser gets a
  cookie that scripts cannot read. The server accepts either.
- **The app keeps its own copy of the data**, and a queue of changes not sent yet, in IndexedDB. It
  opens from that copy and then refreshes. There is no service worker.
- **Updates:** the version number is the number of commits, so it only grows. `deploy/app` builds and
  signs the APK. The app says when a newer one is on olympus and downloads it from there.

## Tested first
A Habits screen with eight buildings, ticks and the Kiosk sheet, as a signed release build on the
Nothing A059 (Android 17), 2026-12-23. Swipes were sent by adb; frames read from `dumpsys gfxinfo`.

| Movement | Frames a second | Uneven frames |
|---|---|---|
| Slow drag | 90 | 0.2% |
| Fast fling | 86 | 1.3% |
| Ticking a window | 90 | none |
| Sheet opening and closing | 80–91 | none that are not deliberate waits |

90 is the rate the phone itself picks for the app. The target was 55.

## Alternatives rejected
- **Keep the TWA** — needs Chrome, and is still a website.
- **Fully native (Kotlin)** — the smoothest, with home screen widgets, but every screen and drawing
  would be built twice, because the PC needs them too. Capacitor can still get single native parts
  (a widget, say) later.
- **React Native** — the November attempt stalled, and the drawings are SVG for the web.

## Consequences
+ Opens at once, with or without a connection. Clearing Chrome's data no longer signs you out.
+ Native features (camera, haptics, notifications) are available when a phase needs them.
− A change to the screens reaches the phone only with a new APK.
− The app and the server can be different versions, so the API must keep accepting the previous app.
