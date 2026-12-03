import { describe, it, expect } from "vitest";
import { pickerRows, CREATE_VALUE } from "./picker-rows.js";

const t = (id: string, name: string, count: number) => ({ id, name, count });
const optics = t("t1", "optics", 4);
const turbulence = t("t2", "turbulence", 7);
const fluid = t("t3", "fluid dynamics", 12);
const fluids101 = t("t4", "fluids-101", 3);
const reflux = t("t5", "reflux", 20);
const history = t("t6", "history", 9);
const all = [optics, turbulence, fluid, fluids101, reflux, history];
const onArticle = [optics, turbulence];

describe("pickerRows", () => {
  it("with no query: the article's tags, then the rest by count", () => {
    const r = pickerRows("", onArticle, all);
    expect(r.onArticle).toEqual([optics, turbulence]);
    expect(r.others.map((o) => o.name)).toEqual([
      "reflux",
      "fluid dynamics",
      "history",
      "fluids-101",
    ]);
    expect(r.create).toBeNull();
    expect(r.preferred).toBeNull();
  });

  it("filters both groups by the query, names that start with it first", () => {
    const r = pickerRows("flu", onArticle, all);
    expect(r.others.map((o) => o.name)).toEqual([
      "fluid dynamics",
      "fluids-101",
      "reflux",
    ]);
    expect(r.onArticle).toEqual([]);
  });

  it("offers to create a query no tag matches by slug", () => {
    const r = pickerRows("  flu ", onArticle, all);
    expect(r.create).toBe("flu");
    expect(r.preferred).toBe(CREATE_VALUE);
  });

  it("prefers the exact match and offers no create", () => {
    const r = pickerRows("Fluid Dynamics", onArticle, all);
    expect(r.create).toBeNull();
    expect(r.preferred).toBe("t3");
  });

  it("matches an exact tag already on the article", () => {
    const r = pickerRows("OPTICS", onArticle, all);
    expect(r.onArticle).toEqual([optics]);
    expect(r.create).toBeNull();
    expect(r.preferred).toBe("t1");
  });

  it("lists the same-slug tag Enter will tick, even with no name match", () => {
    const r = pickerRows("fluids 101", onArticle, all);
    expect(r.others.map((o) => o.name)).toEqual(["fluids-101"]);
    expect(r.create).toBeNull();
    expect(r.preferred).toBe("t4");
  });

  it("lists the ticked same-slug tag in the article's group", () => {
    const r = pickerRows("Optics!", onArticle, all);
    expect(r.onArticle).toEqual([optics]);
    expect(r.create).toBeNull();
    expect(r.preferred).toBe("t1");
  });

  it("offers nothing to create for a query with no letters or digits", () => {
    const r = pickerRows("!!", onArticle, all);
    expect(r.create).toBeNull();
    expect(r.preferred).toBeNull();
  });

  it("breaks count ties by name", () => {
    const a = t("a", "beta", 1);
    const b = t("b", "alpha", 1);
    expect(pickerRows("", [], [a, b]).others).toEqual([b, a]);
  });
});
