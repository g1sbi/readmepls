import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import ShareDialog from "./ShareDialog.svelte";

const client = vi.hoisted(() => ({
  createShare: vi.fn(),
  updateShare: vi.fn(),
  stopShare: vi.fn(),
}));
vi.mock("$lib/share/client.js", () => client);

const share = {
  token: "t".repeat(22),
  url: "https://readmepls.com/s/abc",
  include_highlights: true,
  include_notes: true,
};
const preview = {
  article: { url: "https://example.com/post" },
  content: { title: "A post", site_name: "Example", read_time: 4 },
  highlights: [
    { text: "Marked passage.", note: "My note", start_offset: 1 },
    { text: "Another one.", start_offset: 2 },
  ],
};

let wide = true;
function props(over: Record<string, unknown> = {}) {
  return { open: true, articleId: "a1", preview, onClose: vi.fn(), ...over };
}

beforeEach(() => {
  wide = true;
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: wide,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  client.createShare.mockResolvedValue({ ok: true, share });
  client.updateShare.mockImplementation(
    async (_f: unknown, _t: string, patch: Record<string, boolean>) => ({
      ok: true,
      share: {
        ...share,
        ...patch,
        include_notes:
          patch.include_highlights === false
            ? false
            : (patch.include_notes ?? true),
      },
    }),
  );
  client.stopShare.mockResolvedValue({ ok: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const hl = () => screen.getByRole("switch", { name: "Include my highlights" });
const notes = () => screen.getByRole("switch", { name: "Include my notes" });

describe("ShareDialog", () => {
  it("creates the share once on open and shows the link and preview", async () => {
    render(ShareDialog, props());
    expect(await screen.findByDisplayValue(share.url)).toBeInTheDocument();
    expect(client.createShare).toHaveBeenCalledTimes(1);
    expect(client.createShare).toHaveBeenCalledWith(expect.anything(), "a1");
    expect(screen.getByText("Share this article")).toBeInTheDocument();
    expect(
      screen.getByText("This is what people will see"),
    ).toBeInTheDocument();
    expect(screen.getByText("Marked passage.")).toBeInTheDocument();
    expect(hl()).toHaveAttribute("aria-checked", "true");
    expect(notes()).toHaveAttribute("aria-checked", "true");
  });

  it("does not create a share while closed", () => {
    render(ShareDialog, props({ open: false }));
    expect(client.createShare).not.toHaveBeenCalled();
  });

  it("turning highlights off drops them from the preview and disables notes", async () => {
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(hl());
    expect(screen.queryByText("Marked passage.")).not.toBeInTheDocument();
    expect(notes()).toBeDisabled();
    expect(notes()).toHaveAttribute("aria-checked", "false");
    await waitFor(() =>
      expect(client.updateShare).toHaveBeenCalledWith(
        expect.anything(),
        share.token,
        { include_highlights: false },
      ),
    );
  });

  it("turning notes off hides notes but keeps highlights", async () => {
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    expect(screen.getByText("My note")).toBeInTheDocument();
    await fireEvent.click(notes());
    expect(screen.queryByText("My note")).not.toBeInTheDocument();
    expect(screen.getByText("Marked passage.")).toBeInTheDocument();
    await waitFor(() =>
      expect(client.updateShare).toHaveBeenCalledWith(
        expect.anything(),
        share.token,
        { include_notes: false },
      ),
    );
  });

  it("reverts the toggle and shows the message when saving fails", async () => {
    client.updateShare.mockResolvedValue({
      ok: false,
      message: "Couldn't update the share. Try again.",
    });
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(hl());
    expect(
      await screen.findByText("Couldn't update the share. Try again."),
    ).toBeInTheDocument();
    expect(hl()).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Marked passage.")).toBeInTheDocument();
  });

  it("copies the link and says Copied", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(share.url);
    expect(
      await screen.findByRole("button", { name: "Copied" }),
    ).toBeInTheDocument();
  });

  it("offers Share… only when the browser can share, and shares url and title", async () => {
    const { unmount } = render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    expect(screen.queryByRole("button", { name: "Share…" })).toBeNull();
    unmount();

    const nativeShare = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share: nativeShare });
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(screen.getByRole("button", { name: "Share…" }));
    expect(nativeShare).toHaveBeenCalledWith({
      url: share.url,
      title: "A post",
    });
  });

  it("stop sharing deletes the share and closes", async () => {
    const onClose = vi.fn();
    render(ShareDialog, props({ onClose }));
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(screen.getByRole("button", { name: "Stop sharing" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(client.stopShare).toHaveBeenCalledWith(
      expect.anything(),
      share.token,
    );
  });

  it("shows the private-article error and no link on a 409", async () => {
    client.createShare.mockResolvedValue({
      ok: false,
      message: "Private articles can't be shared.",
    });
    render(ShareDialog, props());
    expect(
      await screen.findByText("Private articles can't be shared."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("is a dialog on wide screens", async () => {
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    expect(screen.getByRole("dialog")).toHaveAttribute(
      "data-slot",
      "dialog-content",
    );
  });

  it("uses the drawer at phone width", async () => {
    wide = false;
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    expect(screen.getByRole("dialog")).toHaveAttribute(
      "data-slot",
      "drawer-content",
    );
  });

  it("saves quick toggles in order and keeps the later toggle's state", async () => {
    const gates: ((v: unknown) => void)[] = [];
    client.updateShare.mockImplementation(
      () => new Promise((res) => gates.push(res)),
    );
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(notes()); // A: notes off
    await fireEvent.click(hl()); // B: highlights off
    // Only A is in flight; B waits its turn.
    await waitFor(() => expect(gates).toHaveLength(1));
    // A answers with the server's pre-B values; B's optimistic state must hold.
    gates[0]!({ ok: true, share: { ...share, include_notes: false } });
    await waitFor(() => expect(gates).toHaveLength(2));
    expect(hl()).toHaveAttribute("aria-checked", "false");
    expect(client.updateShare.mock.calls.map((c) => c[2])).toEqual([
      { include_notes: false },
      { include_highlights: false },
    ]);
    gates[1]!({
      ok: true,
      share: { ...share, include_highlights: false, include_notes: false },
    });
    await waitFor(() => expect(hl()).toHaveAttribute("aria-checked", "false"));
  });

  it("a failed earlier toggle reverts only itself, not a later one", async () => {
    const gates: ((v: unknown) => void)[] = [];
    client.updateShare.mockImplementation(
      () => new Promise((res) => gates.push(res)),
    );
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(notes());
    await fireEvent.click(hl());
    await waitFor(() => expect(gates).toHaveLength(1));
    gates[0]!({ ok: false, message: "Couldn't update the share. Try again." });
    await waitFor(() => expect(gates).toHaveLength(2));
    gates[1]!({
      ok: true,
      share: { ...share, include_highlights: false, include_notes: false },
    });
    await waitFor(() => expect(hl()).toHaveAttribute("aria-checked", "false"));
  });

  it("explains a copy failure when the clipboard is missing", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(
      await screen.findByText(
        "Couldn't copy the link. Copy it from the field above.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy link" }),
    ).toBeInTheDocument();
  });

  it("explains a copy failure when the clipboard rejects", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(
      await screen.findByText(
        "Couldn't copy the link. Copy it from the field above.",
      ),
    ).toBeInTheDocument();
  });

  it("still sends a queued toggle after the dialog closes mid-save", async () => {
    const gates: ((v: unknown) => void)[] = [];
    client.updateShare.mockImplementation(
      () => new Promise((res) => gates.push(res)),
    );
    const { rerender } = render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(notes()); // A: in flight
    await fireEvent.click(hl()); // B: queued behind A
    await waitFor(() => expect(gates).toHaveLength(1));
    await rerender(props({ open: false }));
    gates[0]!({ ok: true, share: { ...share, include_notes: false } });
    // B was the user's intent; closing must not drop it.
    await waitFor(() => expect(gates).toHaveLength(2));
    expect(client.updateShare.mock.calls.map((c) => c[2])).toEqual([
      { include_notes: false },
      { include_highlights: false },
    ]);
  });

  it("reopening while a save is pending waits for it and shows the saved state", async () => {
    const gates: ((v: unknown) => void)[] = [];
    client.updateShare.mockImplementationOnce(
      () => new Promise((res) => gates.push(res)),
    );
    const { rerender } = render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(notes());
    await waitFor(() => expect(gates).toHaveLength(1));
    await rerender(props({ open: false }));
    // The server now holds the toggle, so the reopened create returns it.
    client.createShare.mockResolvedValueOnce({
      ok: true,
      share: { ...share, include_notes: false },
    });
    await rerender(props({ open: true }));
    await Promise.resolve();
    // Reading before the save lands would show the pre-toggle state.
    expect(client.createShare).toHaveBeenCalledTimes(1);
    gates[0]!({ ok: true, share: { ...share, include_notes: false } });
    await screen.findByDisplayValue(share.url);
    expect(client.createShare).toHaveBeenCalledTimes(2);
    expect(notes()).toHaveAttribute("aria-checked", "false");
  });

  it("two consecutive failures end in the server-confirmed state", async () => {
    const gates: ((v: unknown) => void)[] = [];
    client.updateShare.mockImplementation(
      () => new Promise((res) => gates.push(res)),
    );
    const fail = {
      ok: false,
      message: "Couldn't update the share. Try again.",
    };
    render(ShareDialog, props());
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(notes()); // A: notes off (optimistic)
    await fireEvent.click(hl()); // B: highlights off (optimistic)
    await waitFor(() => expect(gates).toHaveLength(1));
    gates[0]!(fail);
    await waitFor(() => expect(gates).toHaveLength(2));
    gates[1]!(fail);
    await waitFor(() => expect(hl()).toHaveAttribute("aria-checked", "true"));
    expect(notes()).toHaveAttribute("aria-checked", "true");
  });

  it("does not PATCH a queued toggle after the share is deleted", async () => {
    const order: string[] = [];
    let release!: (v: unknown) => void;
    client.updateShare.mockImplementation(() => {
      order.push("patch");
      return new Promise((res) => (release = res));
    });
    client.stopShare.mockImplementation(async () => {
      order.push("delete");
      return { ok: true };
    });
    const onClose = vi.fn();
    render(ShareDialog, props({ onClose }));
    await screen.findByDisplayValue(share.url);
    await fireEvent.click(notes());
    await waitFor(() => expect(order).toEqual(["patch"]));
    await fireEvent.click(screen.getByRole("button", { name: "Stop sharing" }));
    // The delete waits for the in-flight save instead of racing it.
    expect(order).toEqual(["patch"]);
    release({ ok: true, share: { ...share, include_notes: false } });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(order).toEqual(["patch", "delete"]);
  });
});
