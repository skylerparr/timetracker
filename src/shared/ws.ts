import { z } from 'zod';
import type { Client, Project, Task, TimeEntry, TimerState } from './schemas';

/** WebSocket endpoint path (same host/port as the RPC API). */
export const WS_PATH = '/ws';

export const CHANNELS = ['clients', 'projects', 'tasks', 'timeEntries', 'timer'] as const;
export const ChannelSchema = z.enum(CHANNELS);
export type Channel = z.infer<typeof ChannelSchema>;

/** Channels whose payloads are records in a collection (keyed by `id`). */
export type ListChannel = Exclude<Channel, 'timer'>;

/** Payload type carried by each channel. */
export interface ChannelData {
  clients: Client;
  projects: Project;
  tasks: Task;
  timeEntries: TimeEntry;
  timer: TimerState;
}

export const EVENT_OPS = ['created', 'updated', 'deleted'] as const;
export const EventOpSchema = z.enum(EVENT_OPS);
export type EventOp = z.infer<typeof EventOpSchema>;

export const channelDescriptions: Record<Channel, string> = {
  clients: 'Client records. `data` is the full Client (also for `deleted`).',
  projects: 'Project records. `data` is the full Project (also for `deleted`).',
  tasks: 'Task records. `data` is the full Task (also for `deleted`).',
  timeEntries: 'Time entries, including the running one. `data` is the full TimeEntry.',
  timer: 'Timer state. Always `op: "updated"`; `data` is the TimerState after the change.',
};

// ---------- client -> server ----------

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('subscribe'), channels: z.array(ChannelSchema).min(1) }),
  z.object({ type: z.literal('unsubscribe'), channels: z.array(ChannelSchema).min(1) }),
  z.object({ type: z.literal('ping') }),
]);
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

// ---------- server -> client ----------

export interface EventMessage<C extends Channel = Channel> {
  type: 'event';
  channel: C;
  op: EventOp;
  data: ChannelData[C];
}

/** Distributes over channels so `channel` narrows `data`. */
export type AnyEventMessage = { [C in Channel]: EventMessage<C> }[Channel];

export type ServerMessage =
  | { type: 'hello'; serverNow: string; channels: readonly Channel[] }
  | { type: 'subscribed'; channels: Channel[] }
  | { type: 'pong'; serverNow: string }
  | { type: 'error'; error: { code: string; message: string } }
  | AnyEventMessage;

/** A domain event before it is wrapped for the wire. */
export type DomainEvent = Omit<AnyEventMessage, 'type'>;
