import type { AITagResult } from "@readmepls/types";
import type { AIProvider } from "./provider.js";
import { MAX_INPUT_CHARS, TAG_PROMPT, parseTagReply } from "./prompt.js";

export type OpenAICompatibleOptions = {
  /** Shown in errors and logs (e.g. "openai", "custom"); never the key. */
  provider: string;
  baseUrl: string;
  apiKey?: string;
  model: string;
  extraBody?: Record<string, unknown>;
  fetchFn?: typeof fetch;
  /** Generous by default so a local model on a CPU can finish. */
  timeoutMs?: number;
};

/** Any server that speaks the OpenAI chat-completions API: OpenAI itself, the
 *  OpenAI-compatible endpoints of Google, Mistral, DeepSeek, Groq and
 *  OpenRouter, and self-hosted servers such as Ollama, LM Studio or vLLM. */
export class OpenAICompatibleProvider implements AIProvider {
  private readonly url: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly opts: OpenAICompatibleOptions) {
    this.url = `${opts.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    this.fetchFn = opts.fetchFn ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 60_000;
  }

  async tagAndSummarize(text: string): Promise<AITagResult> {
    const { provider, apiKey, model, extraBody } = this.opts;
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;

    const res = await this.fetchFn(this.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...extraBody,
        model,
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: TAG_PROMPT + text.slice(0, MAX_INPUT_CHARS),
          },
        ],
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    // Status only: provider error bodies can echo request details.
    if (!res.ok) throw new Error(`${provider} returned HTTP ${res.status}`);

    const data = (await res.json()) as {
      choices?: { message?: { content?: unknown } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim() === "")
      throw new Error(`${provider} returned no reply content`);
    return parseTagReply(content);
  }
}
