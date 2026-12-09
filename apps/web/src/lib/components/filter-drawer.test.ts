import { render, fireEvent, screen } from "@testing-library/svelte";
import { describe, it, expect, vi } from "vitest";

const mq = vi.hoisted(() => ({ matches: false }));
vi.mock("svelte/reactivity", async (orig) => ({
  ...(await orig<typeof import("svelte/reactivity")>()),
  MediaQuery: class {
    get current() {
      return mq.matches;
    }
  },
}));
import FilterDrawer from "./FilterDrawer.svelte";
import { LibraryParams } from "@readmepls/types";

// SourceFilter (used for the source group) calls browserPb() at init.
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({ files: { getURL: () => "" }, baseURL: "" }),
}));

const options = { sources: [], languages: ["en"], authors: ["Jane"] };
const props = (over = {}) => ({
  open: true,
  onClose: () => {},
  params: LibraryParams.parse({}),
  options,
  tags: [{ id: "t1", name: "Dev" }],
  collections: [{ id: "c1", name: "Read later", slug: "read-later" }],
  onChange: () => {},
  onToggleFavorite: () => {},
  onCreateCollection: () => {},
  onRenameCollection: () => {},
  onDeleteCollection: () => {},
  ...over,
});

describe("FilterDrawer", () => {
  it("renders facet groups when open", () => {
    const { getByText } = render(FilterDrawer, props());
    expect(getByText("Read")).toBeTruthy();
    expect(getByText("Reading time")).toBeTruthy();
    expect(getByText("Tags")).toBeTruthy();
  });

  it("titles the sheet in sentence case", () => {
    render(FilterDrawer, props());
    expect(screen.getByRole("heading", { name: "Filters" })).toBeTruthy();
    expect(screen.getByText("Needs attention")).toBeTruthy();
  });

  it("opens as a bottom sheet below md", () => {
    mq.matches = false;
    render(FilterDrawer, props());
    expect(screen.getByRole("dialog").getAttribute("data-side")).toBe("bottom");
  });

  it("opens as a right sheet at md and up", () => {
    mq.matches = true;
    render(FilterDrawer, props());
    expect(screen.getByRole("dialog").getAttribute("data-side")).toBe("right");
  });

  it("chip buttons are pressed-aware with a 44px hit area", () => {
    const { getByLabelText } = render(FilterDrawer, props());
    const btn = getByLabelText("Read: Unread");
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    expect(btn.className).toContain("after:-inset-1");
  });

  it("toggling a read value emits the additive patch", async () => {
    const onChange = vi.fn();
    const { getByLabelText } = render(FilterDrawer, props({ onChange }));
    await fireEvent.click(getByLabelText("Read: Unread"));
    expect(onChange).toHaveBeenCalledWith({ read: ["unread"] });
  });

  it("toggling an already-selected value removes it", async () => {
    const onChange = vi.fn();
    const { getByLabelText } = render(
      FilterDrawer,
      props({
        params: LibraryParams.parse({ read: ["unread"] }),
        onChange,
      }),
    );
    await fireEvent.click(getByLabelText("Read: Unread"));
    expect(onChange).toHaveBeenCalledWith({ read: [] });
  });

  it("saved-date is single-select and emits a scalar", async () => {
    const onChange = vi.fn();
    const { getByLabelText } = render(FilterDrawer, props({ onChange }));
    await fireEvent.click(getByLabelText("Saved: This week"));
    expect(onChange).toHaveBeenCalledWith({ saved: "week" });
  });

  it("clicking the active saved preset clears it back to null", async () => {
    const onChange = vi.fn();
    const { getByLabelText } = render(
      FilterDrawer,
      props({
        params: LibraryParams.parse({ saved: "week" }),
        onChange,
      }),
    );
    await fireEvent.click(getByLabelText("Saved: This week"));
    expect(onChange).toHaveBeenCalledWith({ saved: null });
  });
});
