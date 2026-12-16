import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const DESIGN = join(__dirname, "../../../../../packages/design");

const tokens = readFileSync(join(DESIGN, "src/tokens.css"), "utf8");
const reading = readFileSync(join(__dirname, "reading.css"), "utf8");
const app = readFileSync(join(__dirname, "..", "..", "app.css"), "utf8");

const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");

/** Body of the brace-balanced block opened at `from`. */
function bodyAt(source: string, from: number): string {
  const open = source.indexOf("{", from);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}" && --depth === 0) return source.slice(open + 1, i);
  }
  return "";
}

/** Body of the first block whose prelude is exactly `prelude`. */
function blockOf(source: string, prelude: string): string {
  const src = strip(source);
  const re = new RegExp(
    `(?:^|[}\\s])${prelude.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`,
  );
  const m = re.exec(src);
  if (!m) throw new Error(`no block for ${prelude}`);
  return bodyAt(src, m.index + m[0].length - 1);
}

/** Every rule body in `source` whose selector list contains `selector`. */
function rulesFor(source: string, selector: string): string {
  const src = strip(source);
  const out: string[] = [];
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sels = (m[1] ?? "").split(",").map((s) => s.trim());
    if (sels.includes(selector)) out.push(m[2] ?? "");
  }
  return out.join("\n");
}

describe("reading tokens", () => {
  it("steps the body size per breakpoint", () => {
    expect(blockOf(tokens, ":root")).toMatch(/--reading-size:\s*1\.0625rem;/);
    const tablet = blockOf(
      blockOf(tokens, "@media (min-width: 40rem)"),
      ":root",
    );
    expect(tablet).toMatch(/--reading-size:\s*1\.125rem;/);
    const desk = blockOf(blockOf(tokens, "@media (min-width: 64rem)"), ":root");
    expect(desk).toMatch(/--reading-size:\s*1\.1875rem;/);
  });

  // #28: on a 27" monitor the column was the same ~600px as on a laptop.
  it("widens the column on large monitors", () => {
    const rem = (media: string) =>
      Number(
        /--reading-measure:\s*([\d.]+)rem/.exec(
          blockOf(blockOf(tokens, media), ":root"),
        )?.[1],
      );
    const desk = rem("@media (min-width: 64rem)");
    const large = rem("@media (min-width: 100rem)");
    const huge = rem("@media (min-width: 140rem)");
    expect(large).toBeGreaterThan(desk);
    expect(huge).toBeGreaterThan(large);
  });

  it("orders narrow < standard < wide at every size that has a choice", () => {
    for (const w of ["40rem", "64rem", "100rem", "140rem"]) {
      const media = blockOf(tokens, `@media (min-width: ${w})`);
      const rem = (sel: string) =>
        Number(
          /--reading-measure:\s*([\d.]+)rem/.exec(blockOf(media, sel))?.[1],
        );
      const std = rem(":root");
      expect(rem('[data-reading-width="narrow"]'), w).toBeLessThan(std);
      expect(rem('[data-reading-width="wide"]'), w).toBeGreaterThan(std);
    }
  });

  it("opens the leading in dark", () => {
    expect(blockOf(tokens, '[data-theme="dark"]')).toMatch(
      /--reading-leading-adjust:\s*0\.05;/,
    );
  });
});

describe("reading.css", () => {
  it("is imported from app.css", () => {
    expect(app).toMatch(/@import\s+["'][^"']*reading\.css["']/);
  });

  it("scrolls tables inside themselves", () => {
    const t = rulesFor(reading, ".prose-reader table");
    expect(t).toMatch(/display:\s*block/);
    expect(t).toMatch(/overflow-x:\s*auto/);
  });

  it("scrolls code blocks and display math inside themselves", () => {
    expect(rulesFor(reading, ".prose-reader pre")).toMatch(
      /overflow-x:\s*auto/,
    );
    expect(rulesFor(reading, '.prose-reader math[display="block"]')).toMatch(
      /overflow-x:\s*auto/,
    );
  });

  it("scrolls a long inline formula inside the column", () => {
    const m = rulesFor(reading, ".prose-reader math");
    expect(m).toMatch(/max-width:\s*100%/);
    expect(m).toMatch(/overflow-x:\s*auto/);
  });

  it("aligns equation columns by the worker's columnalign attribute", () => {
    for (const side of ["left", "right"]) {
      expect(
        rulesFor(reading, `.prose-reader mtd[columnalign="${side}"]`),
      ).toMatch(new RegExp(`text-align:\\s*${side}`));
    }
  });

  // Readability strips classes, so the worker's HTML never has ol.references:
  // the list is recognised by its items' ids.
  it("styles a reference list by its note ids", () => {
    document.body.innerHTML =
      '<div class="prose-reader"><ol><li id="cite_note-1">n <a href="#cite_ref-1">↑</a></li></ol><ol><li>plain</li></ol></div>';
    const rules = [...strip(reading).matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const styles = (el: Element, decl: RegExp) =>
      rules.some(
        ([, sel, body]) =>
          decl.test(body ?? "") && el.matches((sel ?? "").trim()),
      );
    const [notes, plain] = document.querySelectorAll("ol");
    expect(styles(notes!, /font-size:\s*0\.875em/)).toBe(true);
    expect(styles(plain!, /font-size:\s*0\.875em/)).toBe(false);
    expect(styles(notes!.querySelector("a")!, /background:\s*none/)).toBe(true);
  });

  it("keeps a jumped-to footnote clear of the fixed header", () => {
    for (const end of ["li[id]", "sup[id]"]) {
      expect(rulesFor(reading, `.prose-reader ${end}`)).toMatch(
        /scroll-margin-top:\s*5rem/,
      );
    }
  });

  // overflow-x makes the formula clip vertically too, and stretched glyphs
  // draw outside its box: pad it, and pull the line back by the same amount.
  it("leaves an inline formula room above and below", () => {
    const m = rulesFor(reading, ".prose-reader math");
    const pad = /padding-block:\s*([\d.]+em)/.exec(m)?.[1];
    expect(pad).toBeDefined();
    expect(m).toContain(`margin-block: -${pad}`);
  });

  it("starts table captions at the column edge", () => {
    expect(rulesFor(reading, ".prose-reader caption")).toMatch(
      /text-align:\s*left/,
    );
  });

  it("caps images at the column", () => {
    expect(rulesFor(reading, ".prose-reader img")).toMatch(/max-width:\s*100%/);
  });

  it("uses a neutral prose selection", () => {
    expect(rulesFor(reading, ".prose-reader ::selection")).toMatch(
      /var\(--color-prose-selection\)/,
    );
  });

  it("keys highlight bands on data-hl-color", () => {
    const sel = '.prose-reader mark[data-hl-color="terracotta"]';
    expect(rulesFor(reading, sel)).toMatch(/var\(--hl-terracotta\)/);
  });

  it("hardcodes no colors", () => {
    expect(strip(reading)).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });
});

describe("chrome inside the article", () => {
  // The reader injects its own controls into .prose-reader (the extraction
  // notice's Retry and Open original). The prose link stroke would repaint
  // them — ink text on an ink pill — so buttons opt out by their slot.
  it("leaves shadcn buttons out of the prose link styling", () => {
    const rules = strip(reading).match(/\.prose-reader a[^{]*\{/g) ?? [];
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules)
      expect(rule).toContain(':not([data-slot="button"])');
  });
});

describe("a new highlight", () => {
  it("draws its band in while data-hl-new is set", () => {
    const rule = rulesFor(reading, ".prose-reader mark[data-hl-new]");
    expect(rule).toMatch(/animation/);
    expect(reading).toMatch(/@keyframes hl-draw/);
  });
});

describe("jumping to a highlight", () => {
  it("redraws the band once while data-hl-flash is set", () => {
    const sel = ".prose-reader mark[data-hl-flash]";
    const rule = rulesFor(reading, sel);
    expect(rule).toMatch(/animation/);
    expect(reading).toMatch(/@keyframes hl-flash/);
  });
});
