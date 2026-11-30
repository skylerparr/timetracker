/** Hand-written prose shared by the OpenAPI description and API.md. */

export const API_TITLE = 'Time Tracker API';

export const conventions = `
A single-user, **server-authoritative** time tracking API. There is no authentication.
The server owns all state and the clock: clients never send "now", they only request changes
and render what the server reports.

## Conventions

### Transport: RPC over HTTP POST
* Every operation is \`POST /rpc/<namespace>.<method>\` with a JSON body (send \`{}\` when a
  method has no parameters). There are no GET/PUT/DELETE resources.
* Requests must use \`Content-Type: application/json\`.
* Success: HTTP \`200\` with \`{ "result": <output> }\`.
* Failure: a 4xx/5xx status with \`{ "error": { "code", "message", "details"? } }\`.
* Unknown properties in the request body are ignored. Optional properties may be omitted;
  defaults are documented per field.

### Data
* Ids are positive integers.
* All instants are UTC ISO-8601 strings with milliseconds, e.g. \`2026-01-12T09:00:00.000Z\`.
* Durations are integer milliseconds.
* Hierarchy: **client → project → task → time entry**. Time is always tracked against a task.

### Server authority
* \`timer.start\` / \`timer.stop\` take no timestamps: the server stamps them.
* Only one timer can run. Starting a timer stops the running one at the same instant,
  inside one transaction. A unique database index enforces this.
* Responses that depend on time include \`serverNow\` so clients can correct for clock skew.

### Deleting
Deleting a client, project or task that still has children fails with \`CONFLICT\`
(\`details.childCounts\` tells you what would be removed). Pass \`"cascade": true\` to delete the
whole subtree. Every removed record produces a \`deleted\` event.

### Real-time updates
Every successful mutation publishes events **after the transaction commits** to the
WebSocket channels listed under *Emits* for each method. See the WebSocket section.
`.trim();

export const websocketGuide = `
Connect to \`ws://<host>:4050/ws\` (the dev frontend proxies \`/ws\` from port 4060).
All frames are JSON text.

**Lifecycle**
1. On connect the server sends \`{ "type": "hello", "serverNow", "channels" }\`.
2. Send \`{ "type": "subscribe", "channels": ["timer", "timeEntries"] }\`. The server replies
   \`{ "type": "subscribed", "channels": [...] }\` with the full set of current subscriptions.
3. Load initial data with the matching \`*.list\` / \`timer.current\` RPC call.
4. Apply each \`event\` frame to your local copy: \`created\`/\`updated\` → upsert by \`id\`,
   \`deleted\` → remove by \`id\`. For \`timer\`, replace your state with \`data\`.
5. On disconnect, reconnect with backoff, re-subscribe, and **refetch**: events sent while
   you were offline are not replayed.

To avoid missing changes, subscribe *before* fetching and replay events that arrive while the
fetch is in flight on top of the fetched result.

The server sends protocol-level pings every 30 s and drops connections that do not answer.
An application-level \`{ "type": "ping" }\` is answered with \`{ "type": "pong", "serverNow" }\`.
Invalid frames are answered with \`{ "type": "error", "error": { "code", "message" } }\`.
`.trim();
