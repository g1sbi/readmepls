import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import CollectionNameDialog from "./CollectionNameDialog.svelte";

const props = (over: Record<string, unknown> = {}) => ({
  open: true,
  title: "Rename collection",
  submitLabel: "Rename",
  initial: "Physics",
  onSubmit: vi.fn(async () => null),
  onClose: vi.fn(),
  ...over,
});

describe("CollectionNameDialog", () => {
  it("starts from the current name, submits the new one and closes", async () => {
    const p = props();
    render(CollectionNameDialog, p);
    const input = await screen.findByLabelText("Name");
    expect(input).toHaveValue("Physics");
    await fireEvent.input(input, { target: { value: "Optics" } });
    await fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    expect(p.onSubmit).toHaveBeenCalledWith("Optics");
    await waitFor(() => expect(p.onClose).toHaveBeenCalled());
  });

  it("stays open and shows why when the name is refused", async () => {
    const p = props({ onSubmit: vi.fn(async () => "Already taken") });
    render(CollectionNameDialog, p);
    await fireEvent.click(
      await screen.findByRole("button", { name: "Rename" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Already taken");
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription(
      "Already taken",
    );
    expect(p.onClose).not.toHaveBeenCalled();
  });
});
