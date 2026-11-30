import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { CHANNELS, ClientMessageSchema, WS_PATH, type Channel, type ServerMessage } from '@shared/ws';
import type { Broadcaster } from './broadcaster';

export interface HubOptions {
  broadcaster: Broadcaster;
  clock: () => number;
  /** Interval for protocol-level pings that drop dead connections. */
  heartbeatMs?: number;
}

interface Peer {
  channels: Set<Channel>;
  alive: boolean;
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
}

/**
 * WebSocket endpoint. Clients subscribe to channels; every domain event
 * published on the broadcaster is forwarded to sockets subscribed to its channel.
 */
export async function wsHub(app: FastifyInstance, opts: HubOptions): Promise<void> {
  const peers = new Map<WebSocket, Peer>();
  const now = () => new Date(opts.clock()).toISOString();

  const unlisten = opts.broadcaster.listen((event) => {
    const payload = JSON.stringify({ type: 'event', ...event });
    for (const [socket, peer] of peers) {
      if (peer.channels.has(event.channel) && socket.readyState === socket.OPEN) socket.send(payload);
    }
  });

  const heartbeat = setInterval(() => {
    for (const [socket, peer] of peers) {
      if (!peer.alive) {
        socket.terminate();
        continue;
      }
      peer.alive = false;
      socket.ping();
    }
  }, opts.heartbeatMs ?? 30_000);
  heartbeat.unref();

  app.addHook('onClose', async () => {
    clearInterval(heartbeat);
    unlisten();
    for (const socket of peers.keys()) socket.close(1001, 'Server shutting down');
  });

  app.get(WS_PATH, { websocket: true }, (socket) => {
    const peer: Peer = { channels: new Set(), alive: true };
    peers.set(socket, peer);
    send(socket, { type: 'hello', serverNow: now(), channels: CHANNELS });

    socket.on('pong', () => {
      peer.alive = true;
    });
    socket.on('close', () => peers.delete(socket));
    socket.on('message', (raw) => {
      let json: unknown;
      try {
        json = JSON.parse(raw.toString());
      } catch {
        return send(socket, { type: 'error', error: { code: 'BAD_REQUEST', message: 'Message is not JSON' } });
      }
      const parsed = ClientMessageSchema.safeParse(json);
      if (!parsed.success) {
        const message = parsed.error.issues.map((i) => `${i.path.join('.') || 'message'}: ${i.message}`).join('; ');
        return send(socket, { type: 'error', error: { code: 'VALIDATION_ERROR', message } });
      }
      const msg = parsed.data;
      if (msg.type === 'ping') return send(socket, { type: 'pong', serverNow: now() });
      for (const channel of msg.channels) {
        if (msg.type === 'subscribe') peer.channels.add(channel);
        else peer.channels.delete(channel);
      }
      send(socket, { type: 'subscribed', channels: [...peer.channels] });
    });
  });
}
