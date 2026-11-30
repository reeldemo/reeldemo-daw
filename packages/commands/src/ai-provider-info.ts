import { isMinimaxM31FlashModel, resolveAiProviderFromEnv } from '@reeldemo/ai-provider';

export function getAiProviderInfo(env: Record<string, string | undefined> = process.env): {
  configured: boolean;
  model?: string;
  showMinimaxCredit: boolean;
} {
  const resolved = resolveAiProviderFromEnv(env);
  if (!resolved.configured || !resolved.config) {
    return { configured: false, showMinimaxCredit: false };
  }
  return {
    configured: true,
    model: resolved.config.model,
    showMinimaxCredit: isMinimaxM31FlashModel(resolved.config.model),
  };
}