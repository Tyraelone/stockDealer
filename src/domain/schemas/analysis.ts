import { z } from 'zod';

const trimmedString = z.string().trim().min(1);

const signalsSchema = z.object({
  trend: z.enum(['positive', 'mixed', 'negative']),
  volume: z.enum(['supportive', 'neutral', 'weak']),
  risk: z.enum(['low', 'elevated', 'high']),
  event: z.enum(['positive', 'none', 'negative']),
}).strict();

export const analysisResultSchema = z.object({
  action: z.enum(['buy', 'watch', 'avoid']),
  confidence: z.number().min(0).max(100),
  signals: signalsSchema,
  reasons: z.array(trimmedString).min(1).max(3),
  risks: z.array(trimmedString).min(1).max(2),
  waitCondition: trimmedString,
  disclaimer: trimmedString,
  sourceMode: z.enum(['local_template', 'remote_enhanced']),
}).strict();

export type AnalysisResult = z.infer<typeof analysisResultSchema>;
