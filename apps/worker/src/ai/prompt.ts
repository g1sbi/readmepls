import { AITagResult } from "@readmepls/types";

// One prompt and one reply parser for every provider, so they all ask for and
// accept the same thing.
export const TAG_PROMPT =
  'Return ONLY JSON: {"tags": string[] (max 8, lowercase), "summary": string (<=2 sentences)} for the article below.\n\n';

/** Article text sent to the model is truncated to this many characters. */
export const MAX_INPUT_CHARS = 12000;

const THINK = /^\s*<think>[\s\S]*?<\/think>\s*/i;
const FENCE = /^\s*```(?:json)?\s*\n?([\s\S]*?)\n?\s*```\s*$/i;

/** Parses a model's reply into tags and a summary. Tolerates a leading
 *  <think> block (local reasoning models) and a Markdown code fence (small
 *  models); anything else that isn't valid JSON of the right shape throws. */
export function parseTagReply(raw: string): AITagResult {
  let text = raw.replace(THINK, "");
  const fenced = text.match(FENCE);
  if (fenced) text = fenced[1] ?? "";
  return AITagResult.parse(JSON.parse(text));
}
