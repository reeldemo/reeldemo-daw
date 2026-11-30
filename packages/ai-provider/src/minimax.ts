/** Detect MiniMax M3.1-Flash for licence attribution in the UI. */

export const MINIMAX_M31_FLASH_MODEL = 'MiniMax-M3.1-Flash';

export function isMinimaxM31FlashModel(model: string | undefined | null): boolean {
  if (!model) return false;
  const norm = model.trim().toLowerCase();
  return norm === MINIMAX_M31_FLASH_MODEL.toLowerCase() || norm.includes('minimax-m3.1-flash');
}