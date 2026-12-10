import { describe, it, expect } from "vitest";
import { deleteArticleMessage } from "./delete-copy.js";

describe("deleteArticleMessage", () => {
  it("names the article and what goes with it", () => {
    expect(deleteArticleMessage("Hello")).toBe(
      "“Hello”, its highlights and any share link will be deleted. This can't be undone.",
    );
  });

  it("says This article when there is no title", () => {
    const generic =
      "This article, its highlights and any share link will be deleted. This can't be undone.";
    expect(deleteArticleMessage(null)).toBe(generic);
    expect(deleteArticleMessage(undefined)).toBe(generic);
    expect(deleteArticleMessage("")).toBe(generic);
    expect(deleteArticleMessage("  ")).toBe(generic);
  });

  it("keeps quotes inside a title verbatim", () => {
    expect(deleteArticleMessage('The "best" “ever”')).toBe(
      '“The "best" “ever””, its highlights and any share link will be deleted. This can\'t be undone.',
    );
  });
});
