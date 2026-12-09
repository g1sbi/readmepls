import { describe, it, expect } from "vitest";
import { Job } from "./job.js";

const row = {
  id: "j1",
  user: "u1",
  canonical_url: "https://example.test/p",
  type: "extract",
  status: "queued",
  attempts: 0,
  last_error: null,
  content: null,
  locked_at: null,
  locked_by: null,
};

describe("Job", () => {
  it("keeps the ai flag", () => {
    expect(Job.parse({ ...row, ai: true }).ai).toBe(true);
  });
  it("reads a missing ai flag as false", () => {
    expect(Job.parse(row).ai).toBe(false);
  });
});
