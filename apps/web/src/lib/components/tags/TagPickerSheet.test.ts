import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";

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

import { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";
import TagPickerSheet from "./TagPickerSheet.svelte";

describe("TagPickerSheet", () => {
  it("is titled Tags, loads every tag and closes from Done", async () => {
    const onClose = vi.fn();
    const c = new ArticleTagsController({} as never);
    await c.load("a1");
    render(TagPickerSheet, { ctl: c, open: true, onClose });
    expect(await screen.findByText("Tags")).toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: /history/ }),
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("uses the pill search", async () => {
    const c = new ArticleTagsController({} as never);
    await c.load("a1");
    render(TagPickerSheet, { ctl: c, open: true, onClose: vi.fn() });
    await screen.findByText("Tags");
    expect(
      document.querySelector('[data-slot="command-input-wrapper"]'),
    ).toHaveAttribute("data-variant", "pill");
  });
});
