import { COMMAND_NAMES } from '@reeldemo/commands';
import { describe, expect, it } from 'vitest';

import { JOB_TOOLS, listMcpToolDefs } from './tool-defs.js';

describe('MCP tool parity', () => {
  it('exposes every command bus mutation as an MCP tool', () => {
    const defs = listMcpToolDefs();
    const names = defs.map((d) => d.name).sort();
    expect(names).toEqual([...COMMAND_NAMES].sort());
  });

  it('includes job stubs', () => {
    expect(JOB_TOOLS.map((t) => t.name)).toEqual(['generate', 'get_job', 'cancel_job']);
  });
});