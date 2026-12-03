import type PocketBase from "pocketbase";
import { slugify } from "@readmepls/core";
import {
  loadArticleTags,
  loadTagOptions,
  findOrCreateTag,
  linkTag,
  unlinkTag,
  type ArticleTag,
  type TagOption,
} from "./actions.js";

export const TAG_SAVE_ERROR = "Couldn't save that tag. Try again.";

/** The reader's tag state. Changes show at once and save in the background;
 *  a failed save puts things back and sets `error`. */
export class ArticleTagsController {
  onArticle = $state<ArticleTag[]>([]);
  all = $state<TagOption[] | null>(null);
  loading = $state(false);
  error = $state<string | null>(null);
  #articleId = "";
  // Tag id -> the save in flight for it, resolving to the saved link id or
  // null if the save failed. Bookkeeping only, not rendered, so not $state.
  #pending: Record<string, Promise<string | null> | undefined> = {};

  constructor(private pb: PocketBase) {}

  get names(): string[] {
    return this.onArticle.map((t) => t.name);
  }

  get onArticleOptions(): TagOption[] {
    const all = this.all ?? [];
    return this.onArticle.map((t) => ({
      id: t.id,
      name: t.name,
      count: all.find((o) => o.id === t.id)?.count ?? 1,
    }));
  }

  async load(articleId: string): Promise<void> {
    this.#articleId = articleId;
    this.onArticle = await loadArticleTags(this.pb, articleId);
  }

  async loadAll(): Promise<void> {
    if (this.all || this.loading) return;
    this.loading = true;
    try {
      this.all = await loadTagOptions(this.pb);
    } finally {
      this.loading = false;
    }
  }

  clearError(): void {
    this.error = null;
  }

  #bump(id: string, by: number) {
    const t = this.all?.find((o) => o.id === id);
    if (t) t.count = Math.max(0, t.count + by);
  }

  async toggle(tag: { id: string; name: string }, on: boolean): Promise<void> {
    const has = this.onArticle.some((t) => t.id === tag.id);
    if (on === has) return;
    if (on) return this.#tick(tag);
    return this.#untick(tag.id);
  }

  async #tick(tag: { id: string; name: string }): Promise<void> {
    this.onArticle.push({ id: tag.id, name: tag.name, linkId: "" });
    const row = this.onArticle[this.onArticle.length - 1]!;
    this.#bump(tag.id, 1);
    const saving = this.#link(tag.id, row);
    this.#pending[tag.id] = saving;
    await saving;
    // A newer tick may have replaced this save; only clear our own entry.
    if (this.#pending[tag.id] === saving) delete this.#pending[tag.id];
  }

  async #link(tagId: string, row: ArticleTag): Promise<string | null> {
    try {
      row.linkId = await linkTag(this.pb, this.#articleId, tagId);
      this.error = null;
      return row.linkId;
    } catch {
      // An untick that raced this save already removed the row and its count,
      // so only undo what is still shown as ticked.
      if (this.onArticle.includes(row)) {
        this.onArticle = this.onArticle.filter((t) => t !== row);
        this.#bump(tagId, -1);
      }
      this.error = TAG_SAVE_ERROR;
      return null;
    }
  }

  async #untick(tagId: string): Promise<void> {
    const at = this.onArticle.findIndex((t) => t.id === tagId);
    const row = this.onArticle[at]!;
    // Remembered by id, not index: other toggles can shift indexes while the
    // unlink is in flight.
    const following = this.onArticle[at + 1]?.id;
    const saving = this.#pending[tagId];
    this.onArticle.splice(at, 1);
    this.#bump(tagId, -1);
    const linkId = saving ? await saving : row.linkId;
    // The save never happened (and its failure was already reported): nothing to unlink.
    if (linkId === null) return;
    try {
      await unlinkTag(this.pb, linkId);
      this.error = null;
    } catch {
      this.#restore({ id: tagId, name: row.name, linkId }, following);
      this.#bump(tagId, 1);
      this.error = TAG_SAVE_ERROR;
    }
  }

  #restore(item: ArticleTag, before: string | undefined) {
    const i =
      before === undefined
        ? -1
        : this.onArticle.findIndex((t) => t.id === before);
    if (i === -1) this.onArticle.push(item);
    else this.onArticle.splice(i, 0, item);
  }

  async create(name: string): Promise<void> {
    const slug = slugify(name.trim());
    if (!slug) return;
    const known = (this.all ?? []).find((t) => slugify(t.name) === slug);
    if (known) return this.toggle(known, true);
    try {
      const tag = await findOrCreateTag(this.pb, name);
      if (this.all && !this.all.some((t) => t.id === tag.id)) {
        this.all.push({ id: tag.id, name: tag.name, count: 0 });
      }
      await this.toggle(tag, true);
    } catch {
      this.error = TAG_SAVE_ERROR;
    }
  }
}
