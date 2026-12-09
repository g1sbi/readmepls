import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  startEphemeralPb,
  makeTestUser,
  type PbHandle,
} from "@readmepls/core/src/pb/test-harness.js";
import { handleCapture, classifySource, pbEnqueue } from "@readmepls/core";
import { claimNextJob } from "./jobs/claim.js";
import { processJob } from "./worker.js";
import { ArticleExtractor } from "./extract/article-extractor.js";
import { MockAIProvider } from "./ai/mock-provider.js";
import { ExtractorRegistry } from "./extract/registry.js";
import type { ExtractIO } from "./extract/extractor.js";
import type { ResolveIO } from "./resolve/resolver.js";
import { ResolverRegistry } from "./resolve/registry.js";
import { FakeEmbedder } from "./embed/fake-embedder.js";

const html = readFileSync(
  fileURLToPath(
    new URL("./extract/fixtures/simple-article.html", import.meta.url),
  ),
  "utf8",
);

let h: PbHandle;
let userId: string;
beforeAll(async () => {
  h = await startEphemeralPb();
  userId = await makeTestUser(h.pb);
}, 30000);
afterAll(() => h?.stop());

const registry = new ExtractorRegistry([new ArticleExtractor()]);
const io: ExtractIO & ResolveIO = {
  fetchHtml: async () => html,
  fetchJson: async () => {
    throw new Error("fetchJson not used in this test");
  },
  fetchRedirectTarget: async () => null,
  runYtDlp: async () => {
    throw new Error("runYtDlp not used in this test");
  },
};

describe("phase-1 end-to-end loop", () => {
  it("capture → worker → content ready → second capture is cache hit", async () => {
    const first = await handleCapture(
      h.pb,
      userId,
      "https://example.com/post",
      { ai: true, enqueue: pbEnqueue(h.pb) },
    );
    expect(first.body.cached).toBe(false);

    const job = await claimNextJob(h.pb, "worker-A");
    expect(job).not.toBeNull();

    await processJob(h.pb, job!.id, {
      io,
      registry,
      resolvers: new ResolverRegistry([]),
      ai: new MockAIProvider({ tags: ["hello"], summary: "A test." }),
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    const done = await h.pb.collection("jobs").getOne(job!.id);
    expect(done.status).toBe("done");

    const second = await handleCapture(
      h.pb,
      userId,
      "https://example.com/post",
      { ai: true, enqueue: pbEnqueue(h.pb) },
    );
    expect(second.body.cached).toBe(true);
  });
});
