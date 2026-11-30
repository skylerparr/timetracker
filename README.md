# Time Tracker

A single-user, server-authoritative time tracker.

- **Backend:** Node.js, Fastify, SQLite (`better-sqlite3`), port **4050**
- **Frontend:** React + TypeScript on Vite, port **4060** (development)
- **API:** RPC over `POST /rpc/<namespace>.<method>`, no REST resources
- **Real time:** WebSocket at `/ws`. Clients subscribe to the `clients`, `projects`, `tasks`, `timeEntries` and `timer` channels.
- **Shared types:** Zod schemas and the RPC contract in `src/shared` are used by both server and client.

## Run

Requires Node 20 or newer.

```bash
npm install
npm run dev        # API on http://localhost:4050, UI on http://localhost:4060
```

Open http://localhost:4060. Vite proxies `/rpc`, `/ws` and `/docs` to port 4050.
Data is stored in `data/timetracker.db`. Set `DB_PATH` to use another file.

| Script | What it does |
| --- | --- |
| `npm run dev` | Server (`tsx watch`) and Vite together |
| `npm test` | Checks the 250-line file limit, then runs all Vitest suites |
| `npm run typecheck` | Type-checks the client, server and test projects |
| `npm run build` | Type-checks and builds the frontend into `dist/client` |
| `npm start` | Production mode: serves the API and the built UI from port 4050 |
| `npm run docs` | Regenerates `API.md` from the shared contract |

Environment variables: `PORT` (default 4050), `HOST` (default `0.0.0.0`), `DB_PATH`, `LOG_LEVEL`.

## API documentation

- `API.md`: the complete reference, covering conventions, error codes, every method with examples, data types and the WebSocket protocol.
- http://localhost:4050/docs: interactive Swagger UI. `/docs/openapi.json` serves the OpenAPI 3.1 spec.

Both are generated from `src/shared/rpc`. A test fails if `API.md` is out of date.

## Layout

```
src/shared/   Zod schemas, RPC contract (methods/*), WebSocket protocol, error codes
src/server/   db/ (migrations), services/ (business rules), rpc/ (router + handlers),
              ws/ (hub + broadcaster), docs/ (OpenAPI + Markdown generators)
src/client/   api/ (typed rpc + socket), hooks/ (useChannel, useTimer, useQuery…),
              components/ (ui primitives, EntityForm, CrudPage, timer/), pages/
tests/        server, shared and client Vitest suites
```

### Adding an RPC method

1. Add a `defineMethod({...})` entry to a file in `src/shared/rpc/methods/`.
2. Add the handler to `src/server/rpc/handlers.ts`. The compiler reports it if it's missing.
3. Run `npm run docs`.

The client can call it right away with `call('ns.method', input)`, fully typed.

## How it works

- **Server authority.** `timer.start` and `timer.stop` take no timestamps, because the server stamps them. A unique partial index allows only one running entry. Starting a timer stops the running one in the same transaction.
- **Events after commit.** Services queue events inside a transaction. They are published only after the commit succeeds, so a failed call never emits.
- **Client cache.** `useChannel` subscribes first, then fetches. It replays events that arrived during the fetch and applies `created`, `updated` and `deleted` events. When the socket reconnects and the server confirms the subscription again, it refetches.
- **Deletes.** Deleting a client, project or task that has children returns `CONFLICT` with child counts. The UI then offers to delete everything (`cascade: true`).
