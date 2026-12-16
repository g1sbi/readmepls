import type { Action, PopupView } from "./view.js";

export interface Credentials {
  email: string;
  password: string;
}

export type OnAction = (a: Action, form?: Credentials) => void;

/** The three nodes render() owns inside the popup's root. */
export const mountPoints =
  '<main id="body" class="p-body"></main>' +
  '<p id="live" class="sr-only" aria-live="polite"></p>' +
  '<footer id="foot" class="p-foot" hidden></footer>';

type Attrs = Record<string, string>;

// Everything below builds nodes with textContent; page titles, URLs and
// emails never pass through an HTML parser.
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
  attrs: Attrs = {},
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function pageCard(p: NonNullable<PopupView["page"]>): HTMLElement {
  const card = el("div", "page-card");
  const fav = el("span", "fav", "", { "aria-hidden": "true" });
  const letter = () => {
    fav.replaceChildren(p.fallbackLetter);
  };
  if (p.favIconUrl && /^https?:/.test(p.favIconUrl)) {
    const img = el("img", "", "", { src: p.favIconUrl, alt: "" });
    img.addEventListener("error", letter);
    fav.append(img);
  } else letter();
  card.append(
    fav,
    el("span", "pc-title", p.title),
    el("span", "pc-host", p.host),
  );
  return card;
}

function skeleton(): HTMLElement[] {
  const card = el("div", "page-card", "", { "aria-hidden": "true" });
  const lines = el("span", "sk-lines");
  lines.append(el("span", "sk sk-title"), el("span", "sk sk-host"));
  card.append(el("span", "fav"), lines);
  return [card, el("span", "sk sk-btn", "", { "aria-hidden": "true" })];
}

function button(v: PopupView["button"], on: OnAction): HTMLButtonElement {
  const b = el("button", "btn", "", {
    type: v.action === "signIn" ? "submit" : "button",
  });
  if (v.variant === "busy") b.classList.add("is-busy");
  if (v.variant === "off") b.classList.add("is-off");
  if (v.variant === "marked") {
    b.classList.add("marker-inverse");
    // Paint ink first, then draw, so the swipe transition actually runs.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => b.classList.add("is-drawn")),
    );
  }
  if (v.variant === "busy")
    b.append(el("span", "spinner", "", { "aria-hidden": "true" }));
  b.append(v.label);
  if (v.kbd) b.append(" ", el("span", "kbd", v.kbd, { "aria-hidden": "true" }));
  b.disabled = v.disabled;
  if (v.action && v.action !== "signIn") {
    const a = v.action;
    b.addEventListener("click", () => on(a));
  }
  return b;
}

function field(
  id: string,
  label: string,
  type: string,
  auto: string,
  value: string,
  invalid: boolean,
) {
  const f = el("div", "field");
  const input = el("input", "", "", {
    id,
    type,
    autocomplete: auto,
    required: "",
  });
  input.value = value;
  if (invalid) input.setAttribute("aria-invalid", "true");
  f.append(el("label", "", label, { for: id }), input);
  return f;
}

function linkRow(l: NonNullable<PopupView["link"]>, on: OnAction): HTMLElement {
  const row = el("div", "after");
  const a = el("button", l.muted ? "link is-muted" : "link", l.label, {
    type: "button",
  });
  a.addEventListener("click", () => on(l.action));
  row.append(a);
  return row;
}

/** Rebuild the popup body and footer for a view; keep the live region. */
export function render(
  root: HTMLElement,
  v: PopupView,
  on: OnAction,
  instanceHost: string,
): void {
  const body = root.querySelector<HTMLElement>("#body")!;
  const live = root.querySelector<HTMLElement>("#live")!;
  const foot = root.querySelector<HTMLElement>("#foot")!;

  // Keep what the user typed across sign-in re-renders (busy, failed).
  const typed = {
    email: body.querySelector<HTMLInputElement>("#email")?.value ?? "",
    password: body.querySelector<HTMLInputElement>("#password")?.value ?? "",
  };

  const parts: HTMLElement[] = [];
  let focusTarget: HTMLElement | null = null;
  const btn = v.layout === "skeleton" ? null : button(v.button, on);

  if (v.layout === "skeleton") parts.push(...skeleton());
  if (v.layout === "page" && v.page) parts.push(pageCard(v.page));
  if (v.layout === "signin" || v.layout === "notice") {
    const intro = el("div", "intro");
    intro.append(
      el("p", "hello", v.heading ?? ""),
      el("p", "sub", v.sub ?? ""),
    );
    parts.push(intro);
  }

  if (v.layout === "signin" && btn) {
    const form = el("form", "signin");
    const email = field(
      "email",
      "Email",
      "email",
      "username",
      typed.email,
      !!v.formError,
    );
    const pw = field(
      "password",
      "Password",
      "password",
      "current-password",
      typed.password,
      !!v.formError,
    );
    form.append(email, pw, btn);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      on("signIn", {
        email: form.querySelector<HTMLInputElement>("#email")!.value,
        password: form.querySelector<HTMLInputElement>("#password")!.value,
      });
    });
    parts.push(form);
    focusTarget = form.querySelector<HTMLInputElement>("#email");
  } else if (btn) {
    parts.push(btn);
    focusTarget = btn.disabled ? null : btn;
  }
  if (v.link) {
    const row = linkRow(v.link, on);
    parts.push(row);
    // After a save the button is spent; Enter should open the article next.
    focusTarget ??= row.querySelector("button");
  }

  body.replaceChildren(...parts);

  // Visible message: above the button for problems, below it for hints. The
  // live region never moves (moving it breaks announcements); it only mirrors
  // the text for screen readers.
  if (v.message && btn) {
    const msg = el("p", `msg is-${v.message.tone}`, v.message.text, {
      "aria-hidden": "true",
    });
    if (v.message.tone === "muted") btn.after(msg);
    else btn.before(msg);
  }
  // Busy and saved states speak through the button label, so announce it.
  const status =
    v.button.variant === "busy" || v.button.variant === "marked"
      ? v.button.label
      : "";
  live.textContent = v.message?.text ?? status;
  live.className = v.message ? `sr-only is-${v.message.tone}` : "sr-only";

  foot.hidden = !v.footer;
  if (v.footer) {
    const out = el("button", "link is-muted", "Sign out", { type: "button" });
    out.addEventListener("click", () => on("signOut"));
    foot.replaceChildren(el("span", "", instanceHost), out);
  }

  focusTarget?.focus();
}
