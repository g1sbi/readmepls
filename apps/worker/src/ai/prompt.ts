import { AITagResult } from "@readmepls/types";

// One prompt and one reply parser for every provider, so they all ask for and
// accept the same thing.
export const TAG_PROMPT =
  'Return ONLY JSON: {"tags": string[] (max 8, lowercase), "summary": string (<=2 sentences)} for the article below.\n\n';

/** Article text sent to the model is truncated to this many characters. */
export const MAX_INPUT_CHARS = 12000;

/** Replies longer than this are rejected unparsed. Real replies are a few
 *  hundred characters; a custom server could send anything. */
export const MAX_REPLY_CHARS = 20000;

/** Parses a model's reply into tags and a summary. Tolerates a leading
 *  <think> block (local reasoning models) and a Markdown code fence (small
 *  models); anything else that isn't valid JSON of the right shape throws.
 *  Plain string handling (no backtracking regex) keeps this linear. */
export function parseTagReply(raw: string): AITagResult {
  if (raw.length > MAX_REPLY_CHARS)
    throw new Error(`reply too long (${raw.length} characters)`);
  let text = raw.trim();
  if (text.toLowerCase().startsWith("<think>")) {
    const end = text.toLowerCase().indexOf("</think>");
    if (end === -1) throw new Error("reply has an unclosed <think> block");
    text = text.slice(end + "</think>".length).trim();
  }
  if (text.startsWith("```") && text.endsWith("```") && text.length >= 6) {
    text = text.slice(3, -3);
    if (text.toLowerCase().startsWith("json")) text = text.slice(4);
  }
  return AITagResult.parse(JSON.parse(text));
}
