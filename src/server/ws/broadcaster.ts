import type { DomainEvent } from '@shared/ws';

export type EventListener = (event: DomainEvent) => void;

/** In-process pub/sub between services (publishers) and the WebSocket hub. */
export class Broadcaster {
  private listeners = new Set<EventListener>();

  publish(event: DomainEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (err) {
        console.error('[broadcaster] listener failed', err);
      }
    }
  }

  listen(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get size(): number {
    return this.listeners.size;
  }
}
