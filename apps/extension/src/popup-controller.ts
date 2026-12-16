import { authFailure, checkToken, login, type PbClient } from "./auth.js";
import { canCapture } from "./can-capture.js";
import { capture } from "./capture-client.js";
import {
  clearSession,
  getConfig,
  getSession,
  setConfig,
  setSession,
  type StorageArea,
} from "./config.js";
import type { Credentials } from "./render.js";
import { articleUrl, hostOf, signupUrl } from "./urls.js";
import type { Action, PageInfo, PopupState } from "./view.js";

export interface PopupDeps {
  storage: StorageArea;
  fetch: typeof fetch;
  activeTab(): Promise<PageInfo>;
  makePb(url: string): PbClient;
  openTab(url: string): void;
  openOptions(): void;
  close(): void;
  onState(s: PopupState): void;
}

export interface Popup {
  boot(): Promise<void>;
  dispatch(a: Action, form?: Credentials): Promise<void>;
  state(): PopupState;
  instanceHost(): string;
}

/** The popup's behaviour, with every browser API injected. */
export function createPopup(deps: PopupDeps): Popup {
  let current: PopupState = { kind: "booting" };
  let instanceUrl = "";
  let token = "";
  let page: PageInfo = { title: "", url: "" };

  const set = (s: PopupState) => {
    current = s;
    deps.onState(s);
  };

  async function pbUrl(): Promise<string> {
    const cfg = await getConfig(deps.storage);
    if (cfg.pbUrl) return cfg.pbUrl;
    const res = await deps.fetch(
      `${instanceUrl.replace(/\/+$/, "")}/api/config`,
    );
    if (!res.ok) throw new Error(`config fetch failed: ${res.status}`);
    const { pbUrl } = (await res.json()) as { pbUrl?: string };
    if (!pbUrl) throw new Error("config returned empty pbUrl");
    await setConfig(deps.storage, { pbUrl });
    return pbUrl;
  }

  async function boot() {
    set({ kind: "booting" });
    instanceUrl = (await getConfig(deps.storage)).instanceUrl;
    let pb: PbClient;
    try {
      pb = deps.makePb(await pbUrl());
    } catch {
      set({ kind: "unreachable", host: hostOf(instanceUrl) });
      return;
    }
    const [session, tab] = await Promise.all([
      getSession(deps.storage),
      deps.activeTab(),
    ]);
    page = tab;
    const check = await checkToken(pb, session.token);
    switch (check.kind) {
      case "valid":
        token = check.token;
        if (token !== session.token) {
          await setSession(deps.storage, { token, email: session.email });
        }
        set({ kind: "ready", page });
        return;
      case "unreachable":
        // Keep the stored session: the server may just be down.
        set({ kind: "unreachable", host: hostOf(instanceUrl) });
        return;
      case "rejected":
        token = "";
        await clearSession(deps.storage);
        set({ kind: "signedOut", note: "expired" });
        return;
      case "none":
        set({ kind: "signedOut" });
        return;
    }
  }

  async function save() {
    // Only from a state that shows a live Save/Try again button; this also
    // swallows a second Enter while the first save is in flight.
    if (current.kind !== "ready" && current.kind !== "failed") return;
    if (!canCapture(page.url)) return;
    set({ kind: "saving", page });
    const r = await capture(deps.fetch, instanceUrl, token, page.url);
    switch (r.kind) {
      case "saved":
      case "already":
        set({
          kind: "saved",
          page,
          articleId: r.articleId,
          already: r.kind === "already",
        });
        return;
      case "unauthorized":
        token = "";
        await clearSession(deps.storage);
        set({ kind: "signedOut", note: "expired" });
        return;
      case "unverified":
        set({ kind: "unverified", page });
        return;
      case "error":
        set({
          kind: "failed",
          page,
          reason: r.message === "network" ? "offline" : "error",
        });
        return;
    }
  }

  async function signIn(form?: Credentials) {
    if (!form || current.kind === "signingIn") return;
    set({ kind: "signingIn" });
    try {
      const pb = deps.makePb(await pbUrl());
      const s = await login(pb, form.email, form.password);
      token = s.token;
      await setSession(deps.storage, s);
      page = await deps.activeTab();
      set({ kind: "ready", page });
    } catch (e) {
      set(
        authFailure(e) === "rejected"
          ? { kind: "signInFailed" }
          : { kind: "unreachable", host: hostOf(instanceUrl) },
      );
    }
  }

  async function dispatch(a: Action, form?: Credentials) {
    switch (a) {
      case "save":
        return save();
      case "signIn":
        return signIn(form);
      case "openArticle":
        if (current.kind === "saved") {
          deps.openTab(articleUrl(instanceUrl, current.articleId));
          deps.close();
        }
        return;
      case "openApp":
        deps.openTab(
          current.kind === "signedOut" || current.kind === "signInFailed"
            ? signupUrl(instanceUrl)
            : instanceUrl,
        );
        deps.close();
        return;
      case "openOptions":
        deps.openOptions();
        deps.close();
        return;
      case "retryBoot":
        return boot();
      case "signOut":
        token = "";
        await clearSession(deps.storage);
        set({ kind: "signedOut" });
        return;
    }
  }

  return {
    boot,
    dispatch,
    state: () => current,
    instanceHost: () => hostOf(instanceUrl),
  };
}
