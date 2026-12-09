import { describe, it, expect } from "vitest";
import { readFileSync, globSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { parse } from "svelte/compiler";

// Guard: user-facing copy is sentence case (brand `readmepls` stays lowercase).
// A string fails when its first character is a lowercase a-z. Strings that are
// data (ids, sort keys, expressions) must not live in a copy holder or copy
// attribute — move them out instead of growing the allow-list.

const srcRoot = resolve(import.meta.dirname, "..");

const COPY_ATTRS = new Set([
  "aria-label",
  "title",
  "placeholder",
  "label",
  "message",
  "confirmLabel",
  "cancelLabel",
  "description",
]);
const HOLDER = /^(GREETINGS|libraryErrorCopy|.*COPY|.*_LABELS)$/;
const SKIP_ELEMENTS = new Set(["code", "pre", "kbd"]);
const INLINE = new Set(["a", "span", "em", "strong", "b", "i", "mark", "abbr"]);

function isExcluded(f: string): boolean {
  return (
    /\.test\.ts$/.test(f) ||
    f.startsWith("routes/dev/") ||
    f.startsWith("lib/components/ui/")
  );
}

const HOSTNAME = /^[a-z0-9.-]+\.[a-z]{2,}$/;

/** Returns a violation message, or null when the string is allowed. */
function check(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  // `#…` (ids, hashes) and `{…}` (expressions) aren't copy.
  if (/^[#{]/.test(s)) return null;
  // Symbol-led copy (`↵ see all`, `→ next`) starts its sentence at the first
  // letter, so test that letter.
  const lead = s.replace(/^[^\p{L}]+/u, "");
  if (!/^[a-z]/.test(lead)) return null;
  if (s === "readmepls") return null;
  if (HOSTNAME.test(s)) return null;
  return s;
}

/** Heads of string literals / template literals inside a TS node. */
function collectStrings(root: ts.Node, skipKeys: boolean): string[] {
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (skipKeys && ts.isPropertyAssignment(n)) {
      visit(n.initializer);
      return;
    }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      out.push(n.text);
      return;
    }
    if (ts.isTemplateExpression(n)) {
      out.push(n.head.text);
      n.templateSpans.forEach((s) => visit(s.expression));
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(root);
  return out;
}

function holderStrings(code: string): string[] {
  const sf = ts.createSourceFile(
    "x.ts",
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      HOLDER.test(n.name.text) &&
      n.initializer
    ) {
      out.push(...collectStrings(n.initializer, true));
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

function exprStrings(code: string): string[] {
  const sf = ts.createSourceFile(
    "x.ts",
    `(${code})`,
    ts.ScriptTarget.Latest,
    true,
  );
  return collectStrings(sf, false);
}

/* eslint-disable @typescript-eslint/no-explicit-any -- svelte AST is loosely typed */
function markupStrings(source: string): string[] {
  const out: string[] = [];
  const ast: any = parse(source, { modern: true });

  const attrStrings = (attr: any) => {
    if (attr.type !== "Attribute" || !COPY_ATTRS.has(attr.name)) return;
    const v = attr.value;
    if (v === true) return;
    const parts = Array.isArray(v) ? v : [v];
    parts.forEach((p: any, i: number) => {
      if (p.type === "Text") {
        if (i === 0) out.push(p.data);
      } else if (p.type === "ExpressionTag") {
        const code = source.slice(p.expression.start, p.expression.end);
        out.push(...exprStrings(code));
      }
    });
  };

  // `continued`: this fragment is the inside of an inline element sitting
  // mid-sentence (`to <a>highlight</a> it`), so its first text is not a
  // sentence start.
  const walk = (nodes: any[], parentName?: string, continued = false) => {
    nodes.forEach((n, i) => {
      const prev = nodes[i - 1];
      if (n.type === "Text") {
        if (parentName && SKIP_ELEMENTS.has(parentName)) return;
        // Continuation of a sentence started by `{expr}` or inline markup.
        if (prev && prev.type === "ExpressionTag") return;
        if (prev && prev.type === "RegularElement" && INLINE.has(prev.name))
          return;
        if (i === 0 && continued) return;
        out.push(n.data);
        return;
      }
      (n.attributes ?? []).forEach(attrStrings);
      const midSentence =
        n.type === "RegularElement" &&
        INLINE.has(n.name) &&
        prev &&
        (prev.type === "ExpressionTag" ||
          (prev.type === "Text" && /[^\s.!?:]\s*$/.test(prev.data)));
      const kids: any[][] = [];
      if (n.fragment?.nodes) kids.push(n.fragment.nodes);
      if (n.consequent?.nodes) kids.push(n.consequent.nodes);
      if (n.alternate?.nodes) kids.push(n.alternate.nodes);
      if (n.body?.nodes) kids.push(n.body.nodes);
      if (n.fallback?.nodes) kids.push(n.fallback.nodes);
      if (n.pending?.nodes) kids.push(n.pending.nodes);
      if (n.then?.nodes) kids.push(n.then.nodes);
      if (n.catch?.nodes) kids.push(n.catch.nodes);
      kids.forEach((k) => walk(k, n.name, Boolean(midSentence)));
    });
  };
  walk(ast.fragment.nodes);

  for (const script of [ast.instance, ast.module]) {
    if (script) {
      out.push(
        ...holderStrings(
          source.slice(script.content.start, script.content.end),
        ),
      );
    }
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

describe("copy is sentence case", () => {
  it("svelte markup, copy attributes and copy holders", () => {
    const files = globSync("**/*.svelte", { cwd: srcRoot })
      .map((f) => f.split("\\").join("/"))
      .filter((f) => !isExcluded(f));
    const offenders: string[] = [];
    for (const f of files) {
      for (const s of markupStrings(
        readFileSync(resolve(srcRoot, f), "utf8"),
      )) {
        const bad = check(s);
        if (bad) offenders.push(`${f}: ${JSON.stringify(bad)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("copy holders in .ts modules", () => {
    const files = globSync("**/*.ts", { cwd: srcRoot })
      .map((f) => f.split("\\").join("/"))
      .filter((f) => !isExcluded(f));
    const offenders: string[] = [];
    for (const f of files) {
      for (const s of holderStrings(
        readFileSync(resolve(srcRoot, f), "utf8"),
      )) {
        const bad = check(s);
        if (bad) offenders.push(`${f}: ${JSON.stringify(bad)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
