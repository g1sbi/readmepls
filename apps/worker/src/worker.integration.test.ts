import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { ClientResponseError } from "pocketbase";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  startEphemeralPb,
  makeTestUser,
  type PbHandle,
} from "@readmepls/core/src/pb/test-harness.js";
import { classifySource } from "@readmepls/core";
import { processJob, type ProcessDeps } from "./worker.js";
import { ArticleExtractor } from "./extract/article-extractor.js";
import { MockAIProvider } from "./ai/mock-provider.js";
import { NullAIProvider } from "./ai/null-provider.js";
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
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

const registry = new ExtractorRegistry([new ArticleExtractor()]);
function ioWith(htmlBody: string): ExtractIO & ResolveIO {
  return {
    fetchHtml: async () => htmlBody,
    fetchJson: async () => {
      throw new Error("fetchJson not used in this test");
    },
    fetchRedirectTarget: async () => null,
    runYtDlp: async () => {
      throw new Error("runYtDlp not used in this test");
    },
  };
}

describe("processJob", () => {
  const failingAi = {
    tagAndSummarize: () => Promise.reject(new Error("boom")),
  };
  const runningJob = (url: string) =>
    h.pb.collection("jobs").create({
      user: "u1",
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
      ai: true,
      locked_by: "worker-A",
      locked_at: new Date().toISOString(),
    });
  const depsWith = (ai: ProcessDeps["ai"]): ProcessDeps => ({
    io: ioWith(html),
    registry,
    resolvers: new ResolverRegistry([]),
    ai,
    classify: classifySource,
    fetchBytes: async () => null,
    embedder: new FakeEmbedder(),
  });

  it("a provider error still finishes the job with the extracted excerpt", async () => {
    const job = await runningJob("https://example.com/ai-fails");
    await processJob(h.pb, job.id, depsWith(failingAi));

    const done = await h.pb.collection("jobs").getOne(job.id);
    expect(done.status).toBe("done");
    const content = await h.pb.collection("content").getOne(done.content);
    expect(content.title).toBe("Hello World Article");
    expect(content.excerpt).toBeTruthy();
    expect(content.ai_tags_json ?? []).toEqual([]);
  });

  it("a provider error keeps tags stored by an earlier run", async () => {
    const job = await runningJob("https://example.com/ai-fails-later");
    await processJob(
      h.pb,
      job.id,
      depsWith(new MockAIProvider({ tags: ["kept"], summary: "Earlier." })),
    );
    // A retry (as /api/retry does) re-runs the same job.
    await h.pb.collection("jobs").update(job.id, {
      status: "running",
      locked_by: "worker-A",
      locked_at: new Date().toISOString(),
    });
    await processJob(h.pb, job.id, depsWith(failingAi));

    const done = await h.pb.collection("jobs").getOne(job.id);
    expect(done.status).toBe("done");
    const content = await h.pb.collection("content").getOne(done.content);
    expect(content.ai_tags_json).toEqual(["kept"]);
    expect(content.excerpt).toBe("Earlier.");
  });

  it("extracts, tags, writes content, and marks job done", async () => {
    const job = await h.pb.collection("jobs").create({
      user: "u1",
      canonical_url: "https://example.com/post",
      type: "extract",
      status: "running",
      attempts: 0,
      ai: true,
      locked_by: "worker-A",
      locked_at: new Date().toISOString(),
    });

    await processJob(h.pb, job.id, {
      io: ioWith(html),
      registry,
      resolvers: new ResolverRegistry([]),
      ai: new MockAIProvider({ tags: ["hello"], summary: "A test." }),
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    const done = await h.pb.collection("jobs").getOne(job.id);
    expect(done.status).toBe("done");
    expect(done.content).toBeTruthy();

    const content = await h.pb.collection("content").getOne(done.content);
    expect(content.title).toBe("Hello World Article");
    expect(content.extract_status).toBe("ok");
    expect(content.ai_tags_json).toEqual(["hello"]);
  });

  it("updates existing content in place instead of colliding on canonical_url (retry-after-failure recovers)", async () => {
    const url = "https://example.com/dup-content";
    const pre = await h.pb.collection("content").create({
      canonical_url: url,
      content_hash: "preexisting",
      source_type: "article",
      extract_status: "failed",
      failure_reason: "no readable content",
    });
    const job = await h.pb.collection("jobs").create({
      user: "u1",
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
    });

    await processJob(h.pb, job.id, {
      io: ioWith(html),
      registry,
      resolvers: new ResolverRegistry([]),
      ai: new MockAIProvider({ tags: ["x"], summary: "s" }),
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    const after = await h.pb.collection("jobs").getOne(job.id);
    expect(after.status).toBe("done");
    expect(after.content).toBe(pre.id);

    const updated = await h.pb.collection("content").getOne(pre.id);
    expect(updated.extract_status).toBe("ok");
    expect(updated.title).toBe("Hello World Article");
  });

  it("marks job failed and increments attempts when extraction fails, and surfaces the failure on any linked article", async () => {
    const url = "https://example.com/empty";
    const userId = await makeTestUser(h.pb);
    const article = await h.pb.collection("articles").create({
      user: userId,
      url,
      canonical_url: url,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    const job = await h.pb.collection("jobs").create({
      user: userId,
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
    });

    await processJob(h.pb, job.id, {
      io: ioWith("<html></html>"),
      registry,
      resolvers: new ResolverRegistry([]),
      ai: new MockAIProvider(),
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    const after = await h.pb.collection("jobs").getOne(job.id);
    expect(after.status).toBe("failed");
    expect(after.attempts).toBe(1);
    expect(after.content).toBeTruthy();

    const content = await h.pb.collection("content").getOne(after.content);
    expect(content.extract_status).toBe("failed");
    expect(content.failure_reason).toBeTruthy();

    const linkedArticle = await h.pb.collection("articles").getOne(article.id);
    expect(linkedArticle.content).toBe(content.id);
  });

  it("does not clear is_private on a linked article when extraction fails", async () => {
    const url = "https://example.com/private-empty";
    const userId = await makeTestUser(h.pb);
    const article = await h.pb.collection("articles").create({
      user: userId,
      url,
      canonical_url: url,
      status: "unread",
      progress: 0,
      is_private: true,
    });
    const job = await h.pb.collection("jobs").create({
      user: userId,
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
    });

    await processJob(h.pb, job.id, {
      io: ioWith("<html></html>"),
      registry,
      resolvers: new ResolverRegistry([]),
      ai: new MockAIProvider(),
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    const linkedArticle = await h.pb.collection("articles").getOne(article.id);
    expect(linkedArticle.content).toBeTruthy();
    expect(linkedArticle.is_private).toBe(true);
  });

  it("completes extraction with empty tags/summary when no AI provider is configured", async () => {
    const job = await h.pb.collection("jobs").create({
      user: "u1",
      canonical_url: "https://example.com/no-ai",
      type: "extract",
      status: "running",
      attempts: 0,
      ai: true,
    });

    await processJob(h.pb, job.id, {
      io: ioWith(html),
      registry,
      resolvers: new ResolverRegistry([]),
      ai: new NullAIProvider(),
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    const done = await h.pb.collection("jobs").getOne(job.id);
    expect(done.status).toBe("done");

    const content = await h.pb.collection("content").getOne(done.content);
    expect(content.ai_tags_json).toEqual([]);
    // excerpt falls back to the extractor's own excerpt, not an AI summary,
    // since ai.summary is "" (falsy) — worker.ts:44 `ai.summary || result.excerpt`.
    expect(content.excerpt).toBeTruthy();
    expect(content.title).toBe("Hello World Article");
  });

  it("never calls the AI provider for a job not flagged for it", async () => {
    const job = await h.pb.collection("jobs").create({
      user: "u1",
      canonical_url: "https://example.com/ai-off",
      type: "extract",
      status: "running",
      attempts: 0,
      ai: false,
    });
    const provider = new MockAIProvider({ tags: ["nope"], summary: "Nope." });
    const spy = vi.spyOn(provider, "tagAndSummarize");

    await processJob(h.pb, job.id, {
      io: ioWith(html),
      registry,
      resolvers: new ResolverRegistry([]),
      ai: provider,
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    expect(spy).not.toHaveBeenCalled();
    const done = await h.pb.collection("jobs").getOne(job.id);
    expect(done.status).toBe("done");
    const content = await h.pb.collection("content").getOne(done.content);
    expect(content.extract_status).toBe("ok");
    expect(content.ai_tags_json).toEqual([]);
    expect(content.excerpt).toBeTruthy();
    expect(content.excerpt).not.toBe("Nope.");
  });

  it("keeps tags and a summary from an earlier run when the job runs no AI", async () => {
    const url = "https://example.com/ai-off-existing";
    const pre = await h.pb.collection("content").create({
      canonical_url: url,
      content_hash: "earlier",
      source_type: "article",
      title: "Earlier",
      excerpt: "An earlier summary.",
      ai_tags_json: ["kept"],
      extract_status: "ok",
    });
    const job = await h.pb.collection("jobs").create({
      user: "u1",
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
      ai: false,
    });

    await processJob(h.pb, job.id, {
      io: ioWith(html),
      registry,
      resolvers: new ResolverRegistry([]),
      ai: new MockAIProvider({ tags: ["nope"], summary: "Nope." }),
      classify: classifySource,
      fetchBytes: async () => null,
      embedder: new FakeEmbedder(),
    });

    const after = await h.pb.collection("content").getOne(pre.id);
    expect(after.title).toBe("Hello World Article");
    expect(after.ai_tags_json).toEqual(["kept"]);
    expect(after.excerpt).toBe("An earlier summary.");
  });

  it("skips an article deleted during extraction", async () => {
    const url = "https://example.com/deleted-mid-extraction";
    const userId = await makeTestUser(h.pb);
    const article = await h.pb.collection("articles").create({
      user: userId,
      url,
      canonical_url: url,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    const job = await h.pb.collection("jobs").create({
      user: userId,
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
    });

    // The owner deletes the article (or their account) after the worker has
    // listed it but before it links it: the real update then 404s.
    const articles = h.pb.collection("articles");
    const realUpdate = articles.update.bind(articles);
    const attempted: string[] = [];
    const spy = vi
      .spyOn(articles, "update")
      .mockImplementation(async (id, body) => {
        attempted.push(id);
        await h.pb.collection("articles").delete(id);
        return realUpdate(id, body);
      });
    try {
      await processJob(h.pb, job.id, {
        io: ioWith(html),
        registry,
        resolvers: new ResolverRegistry([]),
        ai: new MockAIProvider({ tags: ["x"], summary: "s" }),
        classify: classifySource,
        fetchBytes: async () => null,
        embedder: new FakeEmbedder(),
      });
    } finally {
      spy.mockRestore();
    }

    expect(attempted).toEqual([article.id]);
    const done = await h.pb.collection("jobs").getOne(job.id);
    expect(done.status).toBe("done");
    expect(done.content).toBeTruthy();
  });

  it("finishes quietly when the account (article and job) is deleted during extraction", async () => {
    const url = "https://example.com/account-deleted-mid-extraction";
    const userId = await makeTestUser(h.pb);
    await h.pb.collection("articles").create({
      user: userId,
      url,
      canonical_url: url,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    const job = await h.pb.collection("jobs").create({
      user: userId,
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
    });

    const articles = h.pb.collection("articles");
    const realUpdate = articles.update.bind(articles);
    const spy = vi
      .spyOn(articles, "update")
      .mockImplementation(async (id, body) => {
        await h.pb.collection("articles").delete(id);
        await h.pb.collection("jobs").delete(job.id);
        return realUpdate(id, body);
      });
    try {
      await expect(
        processJob(h.pb, job.id, {
          io: ioWith(html),
          registry,
          resolvers: new ResolverRegistry([]),
          ai: new MockAIProvider({ tags: ["x"], summary: "s" }),
          classify: classifySource,
          fetchBytes: async () => null,
          embedder: new FakeEmbedder(),
        }),
      ).resolves.toBeUndefined();
    } finally {
      spy.mockRestore();
    }

    await expect(h.pb.collection("jobs").getOne(job.id)).rejects.toThrow();
  });

  it("finishes quietly when the job is deleted before a failure is recorded", async () => {
    const url = "https://example.com/job-deleted-before-failure";
    const userId = await makeTestUser(h.pb);
    await h.pb.collection("articles").create({
      user: userId,
      url,
      canonical_url: url,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    const job = await h.pb.collection("jobs").create({
      user: userId,
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
    });

    // A non-404 linking error sends the job to the outer catch, whose
    // failure update then finds the job gone.
    const spy = vi
      .spyOn(h.pb.collection("articles"), "update")
      .mockImplementation(async () => {
        await h.pb.collection("jobs").delete(job.id);
        throw new ClientResponseError({ status: 500, response: {} });
      });
    try {
      await expect(
        processJob(h.pb, job.id, {
          io: ioWith(html),
          registry,
          resolvers: new ResolverRegistry([]),
          ai: new MockAIProvider({ tags: ["x"], summary: "s" }),
          classify: classifySource,
          fetchBytes: async () => null,
          embedder: new FakeEmbedder(),
        }),
      ).resolves.toBeUndefined();
    } finally {
      spy.mockRestore();
    }
  });

  it("still fails the job when linking an article errors for another reason", async () => {
    const url = "https://example.com/link-error";
    const userId = await makeTestUser(h.pb);
    await h.pb.collection("articles").create({
      user: userId,
      url,
      canonical_url: url,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    const job = await h.pb.collection("jobs").create({
      user: userId,
      canonical_url: url,
      type: "extract",
      status: "running",
      attempts: 0,
    });

    const spy = vi
      .spyOn(h.pb.collection("articles"), "update")
      .mockRejectedValue(
        new ClientResponseError({ status: 500, response: {} }),
      );
    try {
      await processJob(h.pb, job.id, {
        io: ioWith(html),
        registry,
        resolvers: new ResolverRegistry([]),
        ai: new MockAIProvider({ tags: ["x"], summary: "s" }),
        classify: classifySource,
        fetchBytes: async () => null,
        embedder: new FakeEmbedder(),
      });
    } finally {
      spy.mockRestore();
    }

    const after = await h.pb.collection("jobs").getOne(job.id);
    expect(after.status).toBe("failed");
    expect(after.attempts).toBe(1);
  });
});
