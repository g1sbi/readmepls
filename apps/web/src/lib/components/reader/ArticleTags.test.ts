import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";

vi.mock("$lib/tags/actions.js", () => ({
  loadArticleTags: vi
    .fn()
    .mockResolvedValue([{ id: "t1", name: "optics", linkId: "l1" }]),
  loadTagOptions: vi.fn().mockResolvedValue([
    { id: "t1", name: "optics", count: 4 },
    { id: "t2", name: "history", count: 9 },
  ]),
  findOrCreateTag: vi.fn(),
  linkTag: vi.fn(),
  unlinkTag: vi.fn(),
}));

import * as io from "$lib/tags/actions.js";
import { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";
import ArticleTags from "./ArticleTags.svelte";

async function ctl() {
  const c = new ArticleTagsController({} as never);
  await c.load("a1");
  return c;
}

describe("ArticleTags", () => {
  beforeEach(() => {
    vi.mocked(io.linkTag).mockReset();
  });

  it("shows the tags as a line with a Tag trigger", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    expect(screen.getByRole("button", { name: "optics" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit tags" })).toHaveTextContent(
      "Tag",
    );
  });

  it("opens the picker in a popover on desktop, loading every tag", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    await fireEvent.click(screen.getByRole("button", { name: "Edit tags" }));
    expect(
      await screen.findByRole("option", { name: /history/ }),
    ).toBeInTheDocument();
    expect(io.loadTagOptions).toHaveBeenCalled();
  });

  it("opens the picker from a tag, too", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    await fireEvent.click(screen.getByRole("button", { name: "optics" }));
    expect(
      await screen.findByRole("option", { name: /history/ }),
    ).toBeInTheDocument();
  });

  it("hands off to the sheet on phones", async () => {
    const onOpenSheet = vi.fn();
    render(ArticleTags, { ctl: await ctl(), isDesktop: false, onOpenSheet });
    await fireEvent.click(screen.getByRole("button", { name: "Edit tags" }));
    expect(onOpenSheet).toHaveBeenCalled();
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("returns focus to the trigger on Escape", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    const trigger = screen.getByRole("button", { name: "Edit tags" });
    await fireEvent.click(trigger);
    await screen.findByRole("option", { name: /history/ });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it("returns focus to the trigger on Escape after opening from a tag", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    await fireEvent.click(screen.getByRole("button", { name: "optics" }));
    await screen.findByRole("option", { name: /history/ });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Edit tags" }),
    );
  });

  it("puts a failed tick back and shows why", async () => {
    vi.mocked(io.linkTag).mockRejectedValue(new Error("nope"));
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    await fireEvent.click(screen.getByRole("button", { name: "Edit tags" }));
    await fireEvent.click(
      await screen.findByRole("option", { name: /history/ }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save that tag",
    );
    expect(screen.queryByRole("button", { name: "history" })).toBeNull();
  });
});
