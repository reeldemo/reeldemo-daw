# @reeldemo/ai-provider

MIT-licensed OpenAI-compatible chat client and sketch generation stubs for Reeldemo DAW.

## Configuration (no secrets in repo)

```ts
import { EXAMPLE_LOCAL_COMPATIBLE_CONFIG, OpenAiCompatibleClient, EnvApiKeyProvider } from '@reeldemo/ai-provider';

const client = new OpenAiCompatibleClient({
  config: { ...EXAMPLE_LOCAL_COMPATIBLE_CONFIG, model: process.env.REELDEMO_AI_MODEL! },
  keyProvider: new EnvApiKeyProvider(),
});
```

API keys are read from `REELDEMO_AI_API_KEY` or a custom `ApiKeyProvider` implementation.

- `REELDEMO_AI_MAX_TOKENS` defaults to **1024** — enough for the compact two-track × four-bar tuple sketch with headroom.
- `REELDEMO_AI_RESPONSE_FORMAT` is `json_object` by default (`json_schema` or `none` to override).

Probe a live model once (no endpoint printed):

```bash
pnpm --filter @reeldemo/ai-provider run probe -- "Add a warm bassline and a soft beat under the chords"
```

## Targets

- **reeldemo-cloud** — placeholder base URL (`cloud.reeldemo.example`); not live in M1.
- **openai-compatible** — llama.cpp, Ollama, vLLM, or any compatible server.

## Jobs

Use `startSketchGenerationJob` with the command-bus `JobStore` (`job_id`, `get_job`, `cancel_job`).