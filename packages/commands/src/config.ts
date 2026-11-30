/** How agent/AI command batches are applied by default. */
export type AiApplyMode = 'ai-diff' | 'direct';

export interface BusConfig {
  /** Default: review via AI Diff before applying (product decision: may change). */
  aiApplyMode: AiApplyMode;
}

export const DEFAULT_BUS_CONFIG: BusConfig = {
  aiApplyMode: 'ai-diff',
};