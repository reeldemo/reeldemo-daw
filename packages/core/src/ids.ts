let seq = 0;

export function createId(prefix: string): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}`;
}

/** Reset id sequence (tests only). */
export function resetIdSequence(): void {
  seq = 0;
}