import type { Actor } from '@reeldemo/core';

import type { CommandName } from './commands.js';

export interface ActivityEntry {
  id: string;
  at: string;
  actor: Actor;
  command: CommandName;
  summary: string;
  undoable: boolean;
}

let activitySeq = 0;

export function createActivityEntry(
  actor: Actor,
  command: CommandName,
  summary: string,
): ActivityEntry {
  activitySeq += 1;
  return {
    id: `act_${activitySeq}`,
    at: new Date().toISOString(),
    actor,
    command,
    summary,
    undoable: true,
  };
}