import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

export interface MockOpenAiServer {
  readonly baseUrl: string;
  close(): Promise<void>;
}

export interface MockOpenAiHandlers {
  onChatCompletion?: (body: Record<string, unknown>) => ChatCompletionMockResult;
}

type ChatCompletionMockResult =
  | { mode: 'json'; payload: Record<string, unknown> }
  | { mode: 'stream'; chunks: string[] };

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function startMockOpenAiServer(handlers: MockOpenAiHandlers = {}): Promise<MockOpenAiServer> {
  const defaultHandler = (): ChatCompletionMockResult => ({
    mode: 'json',
    payload: {
      id: 'mock',
      choices: [
        {
          message: { role: 'assistant', content: '{"summary":"mock","tracks":[],"clips":[]}' },
          finish_reason: 'stop',
        },
      ],
    },
  });

  const server: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    void (async () => {
      if (req.method === 'POST' && req.url === '/v1/chat/completions') {
        const body = await readJsonBody(req);
        const mock = (handlers.onChatCompletion ?? defaultHandler)(body);

        if (body.stream === true && mock.mode === 'stream') {
          res.writeHead(200, { 'Content-Type': 'text/event-stream' });
          for (const chunk of mock.chunks) {
            const payload = JSON.stringify({
              choices: [{ delta: { content: chunk }, finish_reason: null }],
            });
            res.write(`data: ${payload}\n\n`);
          }
          res.write('data: [DONE]\n\n');
          res.end();
          return;
        }

        const payload =
          mock.mode === 'json'
            ? mock.payload
            : {
                id: 'mock',
                choices: [
                  {
                    message: { role: 'assistant', content: mock.chunks.join('') },
                    finish_reason: 'stop',
                  },
                ],
              };

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
        return;
      }

      res.writeHead(404);
      res.end();
    })();
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('mock server address unavailable');
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}/v1`,
        close: () =>
          new Promise((closeResolve, closeReject) => {
            server.close((err) => (err ? closeReject(err) : closeResolve()));
          }),
      });
    });
  });
}