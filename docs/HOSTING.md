# Hosting: what is on olympus

Public address: `https://oikos.yalt8826.com`. The path a request takes:

```
phone → Cloudflare → tunnel "hermes-dashboard" → Caddy :9120 → OIKOS 127.0.0.1:8000
```

## Everything OIKOS put there
| What | Where |
|---|---|
| Releases, database, photos of meals and notes, backups, the newest phone app | `~/oikos` |
| Service, starts at boot and restarts after a crash | `~/.config/systemd/user/oikos.service` (written by `deploy/activate.py`) |
| Daily copy of the backups, **on athena** | `~/.config/systemd/user/oikos-copy-backups.*` |
| Tunnel entry for the address | `~/.cloudflared/config.yml` |
| Caddy route, without Authelia | `~/.config/caddy/Caddyfile`, in the `:9120` block |
| DNS record `oikos.yalt8826.com` | Cloudflare, made with `cloudflared tunnel route dns hermes-dashboard oikos.yalt8826.com` |

The two shared files were backed up as `*.bak-20261223-145810` before the change.

```yaml
# config.yml, above the final http_status:404
  - hostname: oikos.yalt8826.com
    service: http://localhost:9120
```
```
# Caddyfile, above the 9router block
	@oikos host oikos.yalt8826.com
	handle @oikos {
		reverse_proxy 127.0.0.1:8000 {
			header_up X-Forwarded-Proto https
		}
	}
```

Caddy runs with its admin interface off and cloudflared does not reload, so a change to either file
needs `systemctl --user restart caddy cloudflared`. That drops Hermes, Papra, 9router and Authelia
for a few seconds.

## Look at it
```sh
systemctl --user status oikos
journalctl --user -u oikos -n 50
curl -s http://127.0.0.1:8000/api/health     # names the running version
```

## Backups
The server copies its database to `~/oikos/backups` on the first look after 04:00, or when it starts
if it was off by then:

| File | Made | Kept |
|---|---|---|
| `night-<day>.db` | every night | 30 |
| `before-<version>-….db` | by every deploy | 10 |
| `by-hand-….db` | `~/oikos/current/deploy/admin backup` | until you delete it |
| `replaced-….db` | by a restore: what was there before it | until you delete it |

Changes older than 90 days leave the history on the same occasion. The photos are files in
`~/oikos/photos`. athena copies the backups and the photos every morning to `~/.local/share/oikos/backups` (`deploy/copy-backups --daily` sets that up) and shows a
desktop warning when the newest night is more than 3 days old.

**Putting one back**, with the server running:
```sh
ssh -t olympus oikos/current/deploy/admin restore oikos/backups/night-2026-12-24.db
```
It checks the file first, asks for a "yes", and keeps what it replaces. The login goes back too, so
sign in again if you are asked to. On a new machine: deploy, copy a file from athena, then the same.

## Good to know
- A brand-new address answers 530 now and then for about half a minute, until Cloudflare has spread it.
- Cloudflare refuses Python's default user agent with 403. The agents' command must send its own.
- Cloudflare adds its analytics script to pages. The app's security policy blocks it, which shows as
  one harmless error in the browser console.

## The agents
`deploy/agents connect noesis` gives an agent the `oikos` skill and its own key, in its Hermes `.env` on
both machines. The key is never shown. It makes a new key each time; the one before stops working.

| | |
|---|---|
| Skill | `~/.hermes/profiles/<agent>/skills/productivity/oikos` on olympus, copied from the live release |
| Hygeia's wake-up | `oikos-meals.path` and `oikos-meals.service` in `~/.config/systemd/user` |
| Key | `OIKOS_URL` and `OIKOS_KEY` in `~/.hermes/profiles/<agent>/.env`, on olympus and athena |

`deploy/agents update` after a deploy that changed the skill, `deploy/agents cut-off noesis` to stop one
at once, `deploy/agents list` to see when each key was last used. Hermes reads an agent's `.env` at every
turn, so no restart is needed. A chat that was already open may not know a new skill.

**Estimating meals.** `deploy/agents meals` sets this up on olympus. A meal saved in the app, or "Ask
again", makes the file `~/oikos/wake/meal`. systemd sees it at once (`oikos-meals.path`) and starts Hygeia
a single time for all that waits (`oikos-meals.service`). If a meal still waits after that, she is started
again after 1 minute, and once more after 5. Nothing runs on a timer, no model is called
without a meal, and nothing is written to a chat. What Hygeia said: `journalctl --user -u oikos-meals`.
To switch it off: `systemctl --user disable --now oikos-meals.path`.

## The phone app
`deploy/app --install` builds, signs and installs it over USB. `deploy/app --publish` puts it in
`~/oikos/app` on olympus instead: the app sees the higher number the next time it is opened, shows
"A new version is ready", downloads it and hands it to Android's installer. Deploy the server first
when both changed, because the new app may ask for something the old server does not have.

`deploy/app --test` installs "OIKOS test" beside the real app. It talks to a server on this PC, port
8010, through the USB cable, so nothing in it touches the live data.

The key and its password are in `~/.config/oikos/signing/` on athena, with a copy in the vault under
`Projects/OIKOS`. An app signed with another key cannot replace the installed one.

**To watch:** Google is starting to require that apps from outside the Play Store come from a
registered developer: Brazil, Indonesia, Singapore and Thailand first (September 2026), everywhere
from 2027. Installing over USB stays possible, and there is a free account for personal use, up to
20 devices. See `developer.android.com/developer-verification`.

## Take it all away
Remove the two blocks above and restart both services; delete the DNS record in Cloudflare;
`systemctl --user disable --now oikos`; delete the unit file; then `~/oikos`, which holds the
database, so copy that out first.
