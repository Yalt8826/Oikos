# ADR-014 — The lock: apps that are closed during a session

**Status:** Accepted · **Date:** 2026-12-29

## Context
Yashas wants the apps that lead away from work to be shut while a session runs, completely, with uninstalling OIKOS as the only
way around it. A daily limit for the same apps, with an agent to ask for more, comes later (`design/mockups/lock.html`).

Android has no permission to close an app. An app can only hear that another one was opened, and put itself in front of it.

## Decision
- **An accessibility service** (`LockService.java`) hears the name of the app and page that opens. It is not allowed to read the screen,
  touch it or hear keys (`res/xml/lock_service.xml`), and what it hears is kept nowhere.
- **`LockActivity.java` stands in front of a closed app.** It shows a page of its own, `client/lock.html`, which is smaller than the app and
  so there sooner. Until it has loaded, or if it never does, the activity is black and hides the app all the same.
- **Only the timer of a session closes apps,** never an event or an activity. One that was started on the PC counts as soon as OIKOS on the
  phone knows of it.
- **The clock decides, not the app.** After every change the app hands over the sessions of the last day and all rounds to come, with their
  times (`lock/keep.ts`). What holds at a moment follows from those (`Plan.java`), also when OIKOS was swiped away or the phone restarted.
- **Open in the breaks of a pomodoro,** and at once after a round that ran to its end.
- **Stopping is no way in.** What ends before its time stays closed for 10 more minutes: a session that was stopped, a break taken early,
  a deleted session, signing out. A session without rounds has no end of its own, so that holds for each of them.
- **Android's Settings are closed with them,** and stay closed in breaks, or the lock could be switched off there for the next round. Some of
  their pages stay open, because other apps need them and nothing can be switched off on them: confirming the PIN of the phone, pairing
  a Bluetooth device, joining a network.
- **The list of apps can't be changed meanwhile.** The phone refuses it, whatever the screen shows.
- **Never closed:** OIKOS, the home screen, and the app for calls.
- **The list stays on the phone.** The server, the backups and the agents know nothing of it.

## Alternatives rejected
- **Usage access and a service that keeps asking** which app is open — up to a second late, with a permanent notification.
- **A window over everything** instead of an activity — one more permission, and the app behind it would play on.
- **A device owner,** which can really switch apps off — needs a phone that was reset, and it could not be uninstalled either.
- **The app's own screen in front** — it would lose the place where it was, and takes longer to open.

## Consequences
+ It works without a connection and costs no battery between two apps.
− What gets past it: the PC, a website in the browser unless that is on the list, a video that plays in a small window already, Safe Mode, and
  uninstalling.
− For an app that is not from the Play Store, Android first asks to "allow restricted settings". It is said where the lock is switched on.
− Android can take the permission away. Then nothing is closed, and Today says so.
− In a session, Settings can't be reached for anything else either. Wi-Fi, Bluetooth and sound are in the panel at the top.
− A session that was stopped on the PC keeps the phone closed until OIKOS on it has heard of that. Opening it is enough.
