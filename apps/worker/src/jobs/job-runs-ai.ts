import { Job } from "@readmepls/types";

const AiFlag = Job.pick({ ai: true });

/**
 * Whether the worker may run the AI provider for a job record read back from
 * PocketBase. Anything but a valid `ai: true` means no AI spend.
 */
export function jobRunsAi(raw: unknown): boolean {
  const parsed = AiFlag.safeParse(raw);
  return parsed.success && parsed.data.ai;
}
