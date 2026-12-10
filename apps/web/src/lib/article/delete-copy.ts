/**
 * The delete confirmation for an article. Names it, because "this can't be
 * undone" alone doesn't say what goes; deleting also takes its highlights and
 * its public share link (both cascade with the article).
 */
export function deleteArticleMessage(title: string | null | undefined): string {
  const t = title?.trim();
  const subject = t ? `“${t}”` : "This article";
  return `${subject}, its highlights and any share link will be deleted. This can't be undone.`;
}
