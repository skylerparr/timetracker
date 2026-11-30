import {
  WS_PATH,
  type AnyEventMessage,
  type Channel,
  type ClientMessage,
  type ServerMessage,
} from '@shared/ws';
import { serverClock } from '../lib/clock';

export type SocketStatus = 'connecting' | 'open' | 'closed';
type EventHandler = (event: AnyEventMessage) => void;
type ReadyHandler = () => void;

interface ChannelSubscription {
  handlers: Set<EventHandler>;
  /** Called each time the server confirms the subscription (initial + every reconnect). */
  onReady: Set<ReadyHandler>;
}

const MIN_DELAY = 500;
const MAX_DELAY = 10_000;

/**
 * One shared WebSocket per tab. Subscriptions are reference counted per
 * channel, re-sent after every reconnect, and confirmed via `subscribed`.
 */
export class SocketClient {
  private ws: WebSocket | null = null;
  private subs = new Map<Channel, ChannelSubscription>();
  private confirmed = new Set<Channel>();
  private statusListeners = new Set<(s: SocketStatus) => void>();
  private pendingSubscribe = new Set<Channel>();
  private flushScheduled = false;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  status: SocketStatus = 'closed';

  constructor(private readonly url: string) {}

  connect(): void {
    this.stopped = false;
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    this.setStatus('connecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => {
      this.attempt = 0;
      this.setStatus('open');
      const channels = [...this.subs.keys()];
      if (channels.length) this.send({ type: 'subscribe', channels });
    };
    ws.onmessage = (e) => this.handle(JSON.parse(String(e.data)) as ServerMessage);
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.confirmed.clear();
      this.setStatus('closed');
      this.scheduleReconnect();
    };
  }

  disconnect(): void {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.ws?.close();
  }

  /** Reconnect immediately (e.g. when the browser comes back online). */
  reconnectNow(): void {
    if (this.status !== 'closed' || this.stopped) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.connect();
  }

  subscribe(channel: Channel, handler: EventHandler, onReady?: ReadyHandler): () => void {
    let sub = this.subs.get(channel);
    if (!sub) {
      sub = { handlers: new Set(), onReady: new Set() };
      this.subs.set(channel, sub);
      this.queueSubscribe(channel);
    }
    sub.handlers.add(handler);
    if (onReady) sub.onReady.add(onReady);

    return () => {
      const current = this.subs.get(channel);
      if (!current) return;
      current.handlers.delete(handler);
      if (onReady) current.onReady.delete(onReady);
      if (current.handlers.size > 0) return;
      this.subs.delete(channel);
      this.confirmed.delete(channel);
      this.pendingSubscribe.delete(channel);
      if (this.status === 'open') this.send({ type: 'unsubscribe', channels: [channel] });
    };
  }

  onStatus(listener: (s: SocketStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  /** Batches subscribe frames made in the same tick (e.g. on first render). */
  private queueSubscribe(channel: Channel): void {
    this.pendingSubscribe.add(channel);
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    queueMicrotask(() => {
      this.flushScheduled = false;
      const channels = [...this.pendingSubscribe].filter((c) => this.subs.has(c));
      this.pendingSubscribe.clear();
      if (channels.length && this.status === 'open') this.send({ type: 'subscribe', channels });
    });
  }

  private handle(msg: ServerMessage): void {
    switch (msg.type) {
      case 'hello':
      case 'pong':
        serverClock.sync(msg.serverNow);
        return;
      case 'subscribed':
        for (const channel of msg.channels) {
          if (this.confirmed.has(channel)) continue;
          this.confirmed.add(channel);
          this.subs.get(channel)?.onReady.forEach((fn) => fn());
        }
        return;
      case 'event':
        this.subs.get(msg.channel)?.handlers.forEach((fn) => fn(msg));
        return;
      case 'error':
        console.warn('[socket] server rejected a frame:', msg.error.message);
        return;
    }
  }

  private send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    const delay = Math.min(MAX_DELAY, MIN_DELAY * 2 ** this.attempt) * (0.8 + Math.random() * 0.4);
    this.attempt++;
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  private setStatus(status: SocketStatus): void {
    this.status = status;
    this.statusListeners.forEach((fn) => fn(status));
  }
}

const protocol = typeof location !== 'undefined' && location.protocol === 'https:' ? 'wss' : 'ws';
const host = typeof location !== 'undefined' ? location.host : 'localhost:4050';

/** The app-wide socket. Vite proxies /ws to the API server in development. */
export const socket = new SocketClient(`${protocol}://${host}${WS_PATH}`);
