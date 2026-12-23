# OIKOS

A small, personal life app: today's tasks, notes, a food log and habits. It runs on a home server
and is installed on the phone.

- What it does and the build order: [docs/PLAN.md](docs/PLAN.md)
- How it looks: [docs/design/README.md](docs/design/README.md)
- Decisions: [stack](docs/adr/001-stack.md), [agents and hosting](docs/adr/002-agents-and-hosting.md)

## Work on it
Needs [uv](https://docs.astral.sh/uv/), Node 22.18 or newer, and pnpm.

```sh
./check                 # every check, server and client; run before each commit

cd server && uv run uvicorn --factory oikos.app:create_app --reload   # the API on :8000
cd client && pnpm install && pnpm dev                                 # the client on :5173
```

`server/` is FastAPI and SQLite. It serves the API under `/api` and, in production, the built client
everywhere else. `client/` is React, TypeScript and Vite.
