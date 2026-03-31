import { z } from 'zod';

const trimmedString = z.string().trim().min(1);

export const stockSchema = z.object({
  ticker: trimmedString,
  name: trimmedString,
  market: z.enum(['SSE', 'SZSE', 'STAR', 'BJSE']),
}).strict();

export type Stock = z.infer<typeof stockSchema>;
