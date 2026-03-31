import { z } from 'zod';

export const analysisResultSchema = z.object({
  action: z.enum(['buy', 'watch', 'avoid']),
  confidence: z.number().min(0).max(100),
  signals: z.object({
    trend: z.enum(['positive', 'mixed', 'negative']),
    volume: z.enum(['supportive', 'neutral', 'weak']),
    risk: z.enum(['low', 'elevated', 'high']),
    event: z.enum(['positive', 'none', 'negative']),
  }),
  reasons: z.array(z.string().min(1)).min(1).max(3),
  risks: z.array(z.string().min(1)).min(1).max(2),
  waitCondition: z.string().min(1),
  disclaimer: z.string().min(1),
  sourceMode: z.enum(['local_template', 'remote_enhanced']),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;
