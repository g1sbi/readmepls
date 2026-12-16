import { canCapture } from "./can-capture.js";
import { hostOf } from "./urls.js";

export interface PageInfo {
  title: string;
  url: string;
  favIconUrl?: string;
}

export type PopupState =
  | { kind: "booting" }
  | { kind: "signedOut"; note?: "expired" }
  | { kind: "signingIn" }
  | { kind: "signInFailed" }
  | { kind: "ready"; page: PageInfo }
  | { kind: "saving"; page: PageInfo }
  | { kind: "saved"; page: PageInfo; articleId: string; already: boolean }
  | { kind: "failed"; page: PageInfo; reason: "offline" | "error" }
  | { kind: "unverified"; page: PageInfo }
  | { kind: "unreachable"; host: string };

export type ButtonVariant = "ink" | "busy" | "off" | "marked";

export type Action =
  | "save"
  | "signIn"
  | "openArticle"
  | "openApp"
  | "openOptions"
  | "retryBoot"
  | "signOut";

export interface PopupView {
  layout: "skeleton" | "signin" | "page" | "notice";
  page?: {
    title: string;
    host: string;
    favIconUrl?: string;
    fallbackLetter: string;
  };
  heading?: string;
  sub?: string;
  button: {
    label: string;
    variant: ButtonVariant;
    disabled: boolean;
    action?: Action;
    kbd?: string;
  };
  message?: { text: string; tone: "muted" | "warn" | "danger" };
  link?: { label: string; action: Action; muted?: boolean };
  formError?: boolean;
  footer: boolean;
}

function pageCard(p: PageInfo): NonNullable<PopupView["page"]> {
  const host = hostOf(p.url);
  const letter = canCapture(p.url) ? host.charAt(0).toUpperCase() : "";
  return {
    title: p.title || p.url || "This page",
    host,
    favIconUrl: p.favIconUrl,
    fallbackLetter: letter || "·",
  };
}

const SIGN_IN = {
  layout: "signin",
  heading: "Sign in to save pages",
  sub: "Use your readmepls account.",
  button: {
    label: "Sign in",
    variant: "ink",
    disabled: false,
    action: "signIn",
  },
  link: { label: "No account? Create one", action: "openApp", muted: true },
  footer: false,
} as const satisfies PopupView;

const OPEN_ARTICLE = {
  label: "Open in readmepls →",
  action: "openArticle",
} as const;

const RETRY = {
  label: "Try again",
  variant: "ink",
  disabled: false,
  action: "save",
} as const;

/** What the popup shows in each state. Pure: the DOM shell renders it. */
export function view(
  state: PopupState,
  ctx: { instanceHost: string },
): PopupView {
  switch (state.kind) {
    case "booting":
      return {
        layout: "skeleton",
        button: { label: "", variant: "off", disabled: true },
        footer: false,
      };
    case "signedOut":
      return state.note === "expired"
        ? {
            ...SIGN_IN,
            sub: "You were signed out. Sign in again to save this page.",
          }
        : { ...SIGN_IN };
    case "signingIn":
      return {
        ...SIGN_IN,
        button: { label: "Signing in…", variant: "busy", disabled: true },
      };
    case "signInFailed":
      return {
        ...SIGN_IN,
        message: { text: "Wrong email or password.", tone: "danger" },
        formError: true,
      };
    case "ready":
      if (!canCapture(state.page.url)) {
        return {
          layout: "page",
          page: pageCard(state.page),
          button: {
            label: "Can't save this page",
            variant: "off",
            disabled: true,
          },
          message: {
            text: "Only web pages (http and https) can be saved.",
            tone: "muted",
          },
          footer: true,
        };
      }
      return {
        layout: "page",
        page: pageCard(state.page),
        button: {
          label: "Save page",
          variant: "ink",
          disabled: false,
          action: "save",
          kbd: "↵",
        },
        footer: true,
      };
    case "saving":
      return {
        layout: "page",
        page: pageCard(state.page),
        button: { label: "Saving…", variant: "busy", disabled: true },
        footer: true,
      };
    case "saved":
      return {
        layout: "page",
        page: pageCard(state.page),
        button: {
          label: state.already
            ? "Already in your library ✓"
            : "Saved to your library ✓",
          variant: "marked",
          disabled: true,
        },
        link: { ...OPEN_ARTICLE },
        footer: true,
      };
    case "failed":
      return {
        layout: "page",
        page: pageCard(state.page),
        message:
          state.reason === "offline"
            ? { text: "You're offline. Nothing was saved.", tone: "warn" }
            : { text: "Couldn't save this page.", tone: "danger" },
        button: { ...RETRY },
        footer: true,
      };
    case "unverified":
      return {
        layout: "page",
        page: pageCard(state.page),
        message: {
          text: "Verify your email to start saving. We sent you a link.",
          tone: "warn",
        },
        button: {
          label: "Open readmepls",
          variant: "ink",
          disabled: false,
          action: "openApp",
        },
        footer: true,
      };
    case "unreachable":
      return {
        layout: "notice",
        heading: `Can't reach ${state.host || ctx.instanceHost}`,
        sub: "Check your connection, or point the extension at your own server.",
        button: {
          label: "Open settings",
          variant: "ink",
          disabled: false,
          action: "openOptions",
        },
        link: { label: "Try again", action: "retryBoot", muted: true },
        footer: false,
      };
  }
}
