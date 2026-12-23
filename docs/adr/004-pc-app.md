# ADR-004 — The PC gets an app too: a small Electron window

**Status:** Accepted · **Date:** 2026-12-23 · Replaces the "PC" part of ADR-001

## Context
ADR-001 gave the PC a web page and ruled out Electron and Tauri. With the PC layouts live, Yashas asked
for "a pc app and not just web browser": its own window, launcher entry and icon.

## Decision
- **The screens are inside the app**, built from the same `client/` code, as on the phone. The app itself
  is `client/pc/`: one window and the code that hands it files.
- **It runs on the Electron that pacman installs** (`/usr/bin/electron43`, there for Obsidian). OIKOS does
  not ship its own, so the app is under 2 MB and security updates arrive with the system. The start script
  takes the newest one installed.
- **The page has the address `app://oikos`.** The window answers it from its own files and hands only
  `/api` on to `https://oikos.yalt8826.com`.
- **Login is a token**, like on the phone. The app keeps its own copy of the data and its queue in
  `~/.local/share/oikos-pc/profile`, so it opens without a connection and sends changes later.
- **The page cannot leave.** It has no access to the PC beyond a web page's, loads nothing from other
  sites, and cannot open other addresses or windows.
- **It hears of changes at once** (added the same day): asking once a minute was too slow beside the phone.
  Every app that is on a screen, the phone's too, now keeps one question open:
  `GET /api/changes/last?after=N`. The server answers when there is a newer change, or after 10 seconds.
  There is no socket to keep alive, and it works through the tunnel as it is. Out of sight an app asks
  nothing, so it costs the phone no battery in a pocket.
- `deploy/pc` installs and updates it, without sudo. The web address keeps working in any browser.

## Alternatives rejected
- **Install the page from Chromium** — a window without tabs, but still the browser, with its profile, and
  it needs a service worker to open without a connection.
- **Tauri** — smaller, but it draws with WebKitGTK, not the engine everything was tested in, and adds Rust
  to the build. Its size advantage is gone when Electron is already installed.

## Consequences
+ Opens at once, with or without a connection, and has its own place in Hyprland (class `oikos`).
− A change to the screens reaches it only with `deploy/pc`.
− Stopping the server takes up to 10 seconds while an app is open, because it waits for that question.
− If Obsidian and every other app that needs Electron are removed, pacman may remove Electron as well. The
  app then says what to install.
