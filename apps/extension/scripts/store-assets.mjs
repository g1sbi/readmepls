// Builds the Chrome Web Store upload: the zip, icon, 1280×800 screenshots,
// the 440×280 promo tile and the listing copy. The popup and settings page in
// the screenshots are the real built pages, run against a stubbed chrome API.
//   pnpm --filter @readmepls/extension store-assets
// Output: $STORE_OUT or ~/Documents/readmepls/2026-12-16-extension/
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { serve } from "./serve.mjs";

const OUT =
  process.env.STORE_OUT ??
  join(homedir(), "Documents/readmepls/2026-12-16-extension");

await import("../package.mjs"); // builds dist/ and zips it
const { version } = JSON.parse(await readFile("manifest.json", "utf8"));
const zip = `readmepls-extension-${version}.zip`;

await mkdir(OUT, { recursive: true });
await copyFile(zip, join(OUT, zip));
await copyFile("icons/icon-128.png", join(OUT, "icon-128.png"));

const INSTANCE = "https://app.readmepls.com";
const PB = "https://pb.readmepls.com";
const PAGE = {
  title: "Navier–Stokes equations",
  url: "https://en.wikipedia.org/wiki/Navier–Stokes_equations",
};

// PocketBase's authStore checks the JWT's exp, so the stub token needs one.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const JWT = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ id: "u1", type: "authRecord", exp: 4102444800 })}.sig`;

/** In-page stand-in for the chrome.* APIs the popup and options page use. */
function stubChrome({ signedIn, jwt, page, instance }) {
  const data = {
    instanceUrl: instance,
    token: signedIn ? jwt : "",
    email: signedIn ? "ada@example.com" : "",
  };
  window.chrome = {
    storage: {
      local: {
        get: async (keys) => Object.fromEntries(keys.map((k) => [k, data[k]])),
        set: async (items) => void Object.assign(data, items),
      },
    },
    tabs: { query: async () => [page], create: async () => {} },
    runtime: { openOptionsPage: async () => {} },
    commands: {
      getAll: async () => [
        { name: "_execute_action", shortcut: "Alt+Shift+S" },
      ],
    },
  };
}

const server = await serve("dist", "assets");
const browser = await chromium.launch();

async function shoot({ path, theme, signedIn = true, size, act }) {
  const ctx = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  const page = await ctx.newPage();
  await page.addInitScript(stubChrome, {
    signedIn,
    jwt: JWT,
    page: PAGE,
    instance: INSTANCE,
  });
  await page.route(`${INSTANCE}/api/config`, (r) =>
    r.fulfill({ json: { pbUrl: PB } }),
  );
  await page.route(`${PB}/**`, (r) =>
    r.fulfill({
      json: { token: JWT, record: { id: "u1", email: "ada@example.com" } },
    }),
  );
  await page.route(`${INSTANCE}/api/capture`, async (r) => {
    await new Promise((x) => setTimeout(x, 300));
    await r.fulfill({ json: { articleId: "a1", cached: false } });
  });
  await page.goto(`${server.origin}/${path}`);
  await page.evaluate(() => document.fonts.ready);
  await act(page);
  const png = await page.locator("body").screenshot();
  await ctx.close();
  return `data:image/png;base64,${png.toString("base64")}`;
}

const POPUP = { width: 320, height: 600 };
const ready = (p) => p.getByRole("button", { name: /Save page/ }).waitFor();
// Mouse users don't see the keyboard focus ring; only the keyboard frame should.
const readyMouse = async (p) => {
  await ready(p);
  await p.evaluate(() => document.activeElement?.blur());
};
const saved = async (p) => {
  await ready(p);
  await p.keyboard.press("Enter");
  await p.locator(".is-drawn").waitFor();
  await p.waitForTimeout(900); // let the marker swipe finish
  await p.evaluate(() => document.activeElement?.blur()); // mouse flow
};
const settings = async (p) => {
  await p.getByRole("button", { name: "Save", exact: true }).click();
  await p.getByText("Connected ✓").waitFor();
  await p.locator("body").evaluate((b) => b.blur?.());
  await p.mouse.click(5, 5);
};

const FRAMES = [
  {
    file: "screenshot-1-save.png",
    theme: "light",
    caption: "Save any page in one *click*",
    sub: "Hit pls in the toolbar on any article. It goes straight to your library.",
    shot: { path: "popup.html", size: POPUP, act: readyMouse },
  },
  {
    file: "screenshot-2-library.png",
    theme: "light",
    caption: "It lands in your *library*",
    sub: "Open it in readmepls to read it clean, highlight it and find it again.",
    shot: { path: "popup.html", size: POPUP, act: saved },
  },
  {
    file: "screenshot-3-dark.png",
    theme: "dark",
    caption: "Light or *dark*, like your system",
    sub: "The popup follows your system theme, just like the app.",
    shot: { path: "popup.html", size: POPUP, act: saved },
  },
  {
    file: "screenshot-4-settings.png",
    theme: "light",
    mode: "page",
    omni: "readmepls extension settings",
    caption: "Your own *server* if you host one",
    sub: "Self-hosting readmepls? Point the extension at it in settings.",
    shot: {
      path: "options.html",
      size: { width: 672, height: 600 },
      act: settings,
    },
  },
  {
    file: "screenshot-5-keyboard.png",
    theme: "dark",
    caption: "*Alt+Shift+S* and you're done",
    sub: "Open it from the keyboard, press Enter, keep reading.",
    shot: { path: "popup.html", size: POPUP, act: ready },
  },
];

try {
  const frame = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  await frame.goto(`${server.origin}/assets/store-frame.html`);
  await frame.evaluate(() => document.fonts.ready);
  for (const f of FRAMES) {
    const shot = await shoot({ ...f.shot, theme: f.theme });
    await frame.evaluate((x) => window.fill(x), {
      theme: f.theme,
      caption: f.caption,
      sub: f.sub,
      omni: f.omni ?? PAGE.url.replace("https://", ""),
      title: PAGE.title,
      shot,
      mode: f.mode ?? "popup",
    });
    await frame.screenshot({ path: join(OUT, f.file) });
  }

  const tile = await browser.newPage({
    viewport: { width: 440, height: 280 },
    deviceScaleFactor: 1,
  });
  await tile.goto(`${server.origin}/assets/promo-tile.html`);
  await tile.evaluate(() => document.fonts.ready);
  await tile.screenshot({ path: join(OUT, "promo-tile-440x280.png") });
} finally {
  await browser.close();
  server.close();
}

await verifyLoads();
await writeFile(join(OUT, "listing.md"), listing(version));
console.log(`store assets → ${OUT}`);

/** Chrome's id for an unpacked extension: sha256 of its absolute path, first
 *  32 hex digits mapped 0-f → a-p. (No background worker to read it from.) */
function unpackedId(path) {
  return createHash("sha256")
    .update(path)
    .digest("hex")
    .slice(0, 32)
    .replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
}

/** Load dist/ as a real unpacked extension and open its popup page. */
async function verifyLoads() {
  const dist = resolve("dist");
  const profile = await mkdtemp(join(tmpdir(), "readmepls-ext-"));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
  try {
    const page = await ctx.newPage();
    const id = unpackedId(dist);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(`chrome-extension://${id}/popup.html`);
    await page.locator(".wordmark").waitFor();
    const font = await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check("700 16px Ronzino");
    });
    // The popup will try to reach app.readmepls.com; network errors from that
    // are expected here. Script errors are not.
    const scriptErrors = errors.filter(
      (e) => !/Failed to load resource|fetch/i.test(e),
    );
    if (!font || scriptErrors.length) {
      throw new Error(
        `popup check failed: font=${font} errors=${scriptErrors.join(" | ")}`,
      );
    }
    console.log(
      `real extension loads (id ${id}), Ronzino renders, no script errors`,
    );
  } finally {
    await ctx.close();
    await rm(profile, { recursive: true, force: true });
  }
}

function listing(v) {
  return `# Chrome Web Store listing — readmepls ${v}

Upload \`readmepls-extension-${v}.zip\` (manifest at the archive root).

## Name

readmepls — save to library

## Summary (≤132 chars)

Save the page you're on to your readmepls library in one click, then read it clean with highlights and search.

## Description

readmepls is a reader-first library for the things you mean to read.

This extension adds a pls button to your toolbar. On any article, click it
(or press Alt+Shift+S) and press Enter: the page goes straight to your
readmepls library, where it's extracted into a clean reading view you can
highlight, tag and search.

- One click or one shortcut to save.
- Tells you when a page is already in your library.
- Follows your system's light or dark theme.
- Works with readmepls.com or your own self-hosted server.

You need a readmepls account (free) or your own readmepls server.

## Category

Productivity

## Assets

- Icon: icon-128.png
- Screenshots (1280×800): screenshot-1-save.png … screenshot-5-keyboard.png
- Small promo tile (440×280): promo-tile-440x280.png

## Permission justifications

- **activeTab** — reads the URL and title of the tab you're on, only when you
  open the popup, so that page can be saved.
- **storage** — keeps your server address and sign-in session on this device.
- **Content script on app.readmepls.com** — marks the page so the web app knows
  the extension is installed (it hides the "get the extension" prompt). It
  reads nothing.

## Privacy

The extension sends the URL of the page you choose to save to your readmepls
server, and nothing else. No analytics, no tracking.
`;
}
