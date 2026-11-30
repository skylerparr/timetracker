import { z } from 'zod';
import { EmptyInputSchema, TimestampSchema } from '../../schemas';
import { defineMethod } from '../contract';

export const systemMethods = {
  'system.ping': defineMethod({
    summary: 'Health check',
    description: 'Returns `pong` and the server clock. Useful for liveness probes and clock-offset estimation.',
    input: EmptyInputSchema,
    output: z.object({
      message: z.literal('pong'),
      serverNow: TimestampSchema,
      version: z.string().describe('Application version'),
    }),
    errors: [],
    emits: [],
    example: {
      input: {},
      output: { message: 'pong', serverNow: '2026-01-12T10:45:00.000Z', version: '0.1.0' },
    },
  }),
};
