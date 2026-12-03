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
    if (on) {
      this.onArticle.push({ id: tag.id, name: tag.name, linkId: "" });
      this.#bump(tag.id, 1);
      try {
        const linkId = await linkTag(this.pb, this.#articleId, tag.id);
        const row = this.onArticle.find((t) => t.id === tag.id);
        if (row) row.linkId = linkId;
        this.error = null;
      } catch {
        this.onArticle = this.onArticle.filter((t) => t.id !== tag.id);
        this.#bump(tag.id, -1);
        this.error = TAG_SAVE_ERROR;
      }
      return;
    }
    const at = this.onArticle.findIndex((t) => t.id === tag.id);
    const [removed] = this.onArticle.splice(at, 1);
    this.#bump(tag.id, -1);
    try {
      await unlinkTag(this.pb, removed!.linkId);
      this.error = null;
    } catch {
      this.onArticle.splice(at, 0, removed!);
      this.#bump(tag.id, 1);
      this.error = TAG_SAVE_ERROR;
    }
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
