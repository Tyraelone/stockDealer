import { z } from 'zod';

export const stockSchema = z.object({
  ticker: z.string().min(1),
  name: z.string().min(1),
  market: z.enum(['SSE', 'SZSE', 'STAR', 'BJSE']),
});

export type Stock = z.infer<typeof stockSchema>;
