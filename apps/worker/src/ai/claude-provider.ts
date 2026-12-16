import type Anthropic from "@anthropic-ai/sdk";
import type { AITagResult } from "@readmepls/types";
import type { AIProvider } from "./provider.js";
import { MAX_INPUT_CHARS, TAG_PROMPT, parseTagReply } from "./prompt.js";

export class ClaudeProvider implements AIProvider {
  constructor(
    private client: Pick<Anthropic, "messages">,
    private model: string,
  ) {}

  async tagAndSummarize(text: string): Promise<AITagResult> {
    // Fixed messages only: the worker logs these, and SDK errors can carry
    // response bodies.
    let msg: Anthropic.Message;
    try {
      msg = await this.client.messages.create({
        model: this.model,
        max_tokens: 512,
        messages: [
          {
            role: "user",
            content: TAG_PROMPT + text.slice(0, MAX_INPUT_CHARS),
          },
        ],
      });
    } catch {
      throw new Error("anthropic request failed");
    }
    const block = msg.content.find((b) => b.type === "text");
    const raw = block && "text" in block ? (block.text as string) : "";
    try {
      return parseTagReply(raw);
    } catch {
      throw new Error("anthropic returned an unusable reply");
    }
  }
}
