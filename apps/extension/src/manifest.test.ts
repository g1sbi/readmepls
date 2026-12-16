import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));

const ICONS = {
  "16": "icons/icon-16.png",
  "32": "icons/icon-32.png",
  "48": "icons/icon-48.png",
  "128": "icons/icon-128.png",
};

describe("manifest", () => {
  it("ships the pls icon at every size Chrome asks for", () => {
    expect(manifest.icons).toEqual(ICONS);
    expect(manifest.action.default_icon).toEqual(ICONS);
    for (const p of Object.values(ICONS)) {
      expect(existsSync(join(root, p)), p).toBe(true);
    }
  });

  it("opens the popup with Alt+Shift+S", () => {
    expect(manifest.commands._execute_action.suggested_key.default).toBe(
      "Alt+Shift+S",
    );
  });

  it("asks for no new permissions", () => {
    expect(manifest.permissions).toEqual(["activeTab", "storage"]);
  });

  it("names the toolbar button in sentence case", () => {
    expect(manifest.action.default_title).toBe("Save to readmepls");
  });
});
