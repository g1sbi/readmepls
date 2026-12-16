import { describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider } from "./openai-compatible-provider.js";
import { MAX_INPUT_CHARS, TAG_PROMPT } from "./prompt.js";

const reply = (content: unknown, status = 200) =>
  new Response(JSON.stringify(content), {
    status,
    headers: { "content-type": "application/json" },
  });
const ok = () =>
  reply({
    choices: [{ message: { content: '{"tags":["a"],"summary":"s"}' } }],
  });

function make(
  fetchFn: typeof fetch,
  extra: Partial<
    ConstructorParameters<typeof OpenAICompatibleProvider>[0]
  > = {},
) {
  return new OpenAICompatibleProvider({
    provider: "openai",
    baseUrl: "http://h/v1/",
    apiKey: "k-secret",
    model: "m-1",
    fetchFn,
    ...extra,
  });
}

describe("OpenAICompatibleProvider", () => {
  it("posts the prompt to {baseUrl}/chat/completions", async () => {
    const fetchFn = vi.fn(async () => ok());
    await make(fetchFn as unknown as typeof fetch).tagAndSummarize(
      "x".repeat(MAX_INPUT_CHARS + 500),
    );
    const [url, init] = fetchFn.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("http://h/v1/chat/completions");
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("m-1");
    expect(body.max_tokens).toBe(1024);
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].role).toBe("user");
    expect(body.messages[0].content.startsWith(TAG_PROMPT)).toBe(true);
    expect(body.messages[0].content.length).toBe(
      TAG_PROMPT.length + MAX_INPUT_CHARS,
    );
  });

  it("sends extra request fields the provider needs", async () => {
    const fetchFn = vi.fn(async () => ok());
    await make(fetchFn as unknown as typeof fetch, {
      extraBody: { reasoning_effort: "minimal" },
    }).tagAndSummarize("t");
    const init = (fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(String(init.body)).reasoning_effort).toBe("minimal");
  });

  it("sends a Bearer key when set and none when not", async () => {
    const withKey = vi.fn(async () => ok());
    await make(withKey as unknown as typeof fetch).tagAndSummarize("t");
    const h1 = new Headers(
      (withKey.mock.calls[0] as unknown as [string, RequestInit])[1].headers,
    );
    expect(h1.get("authorization")).toBe("Bearer k-secret");

    const noKey = vi.fn(async () => ok());
    await make(noKey as unknown as typeof fetch, {
      apiKey: undefined,
    }).tagAndSummarize("t");
    const h2 = new Headers(
      (noKey.mock.calls[0] as unknown as [string, RequestInit])[1].headers,
    );
    expect(h2.has("authorization")).toBe(false);
  });

  it("returns parsed tags", async () => {
    const res = await make((async () =>
      ok()) as unknown as typeof fetch).tagAndSummarize("t");
    expect(res).toEqual({ tags: ["a"], summary: "s" });
  });

  it("throws on non-2xx without leaking the key", async () => {
    const p = make((async () =>
      reply(
        { error: { message: "bad key k-secret" } },
        401,
      )) as unknown as typeof fetch);
    const err = (await p
      .tagAndSummarize("t")
      .catch((e: unknown) => e)) as Error;
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toContain("openai");
    expect(err.message).toContain("401");
    expect(err.message).not.toContain("k-secret");
  });

  it("throws on a reply with no content", async () => {
    for (const body of [
      { choices: [] },
      { choices: [{ message: { content: "" } }] },
      {},
    ]) {
      await expect(
        make((async () =>
          reply(body)) as unknown as typeof fetch).tagAndSummarize("t"),
      ).rejects.toThrow(/openai/);
    }
  });

  it("aborts after the timeout", async () => {
    const hang = ((_: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(init.signal?.reason ?? new Error("aborted")),
        );
      })) as unknown as typeof fetch;
    await expect(
      make(hang, { timeoutMs: 10 }).tagAndSummarize("t"),
    ).rejects.toThrow();
  });

  it("network failures throw a fixed message, not the underlying one", async () => {
    const boom = (async () => {
      throw new Error("connect ECONNREFUSED http://user:pw@h/v1 k-secret");
    }) as unknown as typeof fetch;
    const err = (await make(boom)
      .tagAndSummarize("t")
      .catch((e: unknown) => e)) as Error;
    expect(err.message).toBe("openai request failed");
  });

  it("an unusable reply throws without echoing the reply", async () => {
    const p = make((async () =>
      reply({
        choices: [{ message: { content: "not json private-text" } }],
      })) as unknown as typeof fetch);
    const err = (await p
      .tagAndSummarize("t")
      .catch((e: unknown) => e)) as Error;
    expect(err.message).toBe("openai returned an unusable reply");
  });

  it("uses the token field and limit it is given", async () => {
    const fetchFn = vi.fn(async () => ok());
    await make(fetchFn as unknown as typeof fetch, {
      tokenField: "max_completion_tokens",
      maxTokens: 4096,
    }).tagAndSummarize("t");
    const body = JSON.parse(
      String(
        (fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body,
      ),
    );
    expect(body.max_completion_tokens).toBe(4096);
    expect(body).not.toHaveProperty("max_tokens");
  });
});
