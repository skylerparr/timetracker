/**
 * Server clock estimate. The server is authoritative for time; the client only
 * tracks the offset between its clock and the server's to tick durations.
 */
let offsetMs = 0;

export const serverClock = {
  /** Record a server timestamp observed "just now". */
  sync(serverNowIso: string): void {
    const server = Date.parse(serverNowIso);
    if (!Number.isNaN(server)) offsetMs = server - Date.now();
  },
  now(): number {
    return Date.now() + offsetMs;
  },
  get offsetMs(): number {
    return offsetMs;
  },
};
