import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { OpenAiCompatibleClient } from './client.js';
import { EnvApiKeyProvider } from './key-provider.js';
import { resolveAiProviderFromEnv } from './env-config.js';
import { parseAndNormalizeSketchCompletion, truncateForAiLog } from './normalize-sketch-json.js';
import { buildSketchGenerationMessages, resolveChatResponseFormat } from './sketch-request.js';
import { sketchContextSchema, sketchResultSchema } from './sketch-schema.js';
import { validateSketchMusicalContent } from './sketch-content-validation.js';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadProbeContext() {
  const path = join(packageRoot, 'test', 'fixtures', 'probe-chords-context.json');
  return sketchContextSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

export async function runSketchProbe(prompt: string, env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const resolved = resolveAiProviderFromEnv(env as Record<string, string | undefined>);
  if (!resolved.configured || !resolved.config) {
    console.error('PROBE: FAIL — AI provider not configured (set REELDEMO_AI_BASE_URL and REELDEMO_AI_MODEL)');
    return 1;
  }

  const context = loadProbeContext();
  const client = new OpenAiCompatibleClient({
    config: resolved.config,
    keyProvider: new EnvApiKeyProvider(resolved.config.apiKeyEnvVar),
  });

  const messages = buildSketchGenerationMessages({ prompt, context, attempt: 0 });
  const responseFormat = resolveChatResponseFormat(client.getResponseFormat());

  console.log(`PROBE: model=${resolved.config.model} max_tokens=${resolved.config.maxTokens}`);
  const response = await client.chatCompletion({
    messages,
    temperature: client.getSketchTemperature(),
    ...(responseFormat ? { response_format: responseFormat } : {}),
  });

  const content = response.choices[0]?.message?.content ?? '';
  console.log('PROBE raw (truncated):');
  console.log(truncateForAiLog(content, 2048));

  let normalized: unknown;
  try {
    normalized = parseAndNormalizeSketchCompletion(content);
  } catch (err) {
    console.error('PROBE: FAIL — parse', err instanceof Error ? err.message : String(err));
    return 1;
  }

  console.log('PROBE normalized (truncated):');
  console.log(truncateForAiLog(JSON.stringify(normalized), 2048));

  try {
    const sketch = sketchResultSchema.parse(normalized);
    const musical = validateSketchMusicalContent(sketch, context);
    if (musical) {
      console.error(`PROBE: FAIL — ${musical}`);
      return 1;
    }
    for (const track of sketch.tracks) {
      const noteCount = sketch.clips
        .filter((c) => c.trackId === track.id)
        .reduce((n, c) => n + c.notes.length, 0);
      console.log(`PROBE track ${track.name}: ${noteCount} notes`);
    }
    console.log('PROBE: PASS');
    return 0;
  } catch (err) {
    console.error('PROBE: FAIL — validation', err instanceof Error ? err.message : String(err));
    return 1;
  }
}

async function main() {
  const prompt =
    process.argv.slice(2).join(' ').trim() ||
    'Add a warm bassline and a soft beat under the chords';
  const code = await runSketchProbe(prompt);
  process.exit(code);
}

const invoked = process.argv[1]?.includes('probe-sketch');
if (invoked) {
  void main();
}