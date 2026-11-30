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

## Targets

- **reeldemo-cloud** — placeholder base URL (`cloud.reeldemo.example`); not live in M1.
- **openai-compatible** — llama.cpp, Ollama, vLLM, or any compatible server.

## Jobs

Use `startSketchGenerationJob` with the command-bus `JobStore` (`job_id`, `get_job`, `cancel_job`).