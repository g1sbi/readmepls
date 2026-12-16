import {
  clearSession,
  getConfig,
  getSession,
  setConfig,
  type StorageArea,
} from "./config.js";
import { checkInstance, shortcutLabel } from "./options-model.js";

const storage: StorageArea = {
  get: (keys) => chrome.storage.local.get(keys),
  set: (items) => chrome.storage.local.set(items),
};

const $ = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

function status(text: string, tone: "muted" | "warn" | "danger" = "muted") {
  const s = $("status");
  s.textContent = text;
  s.className = `msg is-${tone}`;
}

async function renderAccount() {
  const { token, email } = await getSession(storage);
  const signedIn = Boolean(token);
  $("who").textContent = signedIn ? email || "Signed in" : "Not signed in";
  $("who-sub").textContent = signedIn
    ? "Signed in"
    : "Sign in from the toolbar popup.";
  $("signout").hidden = !signedIn;
}

async function load() {
  const cfg = await getConfig(storage);
  $<HTMLInputElement>("instance").value = cfg.instanceUrl;
  await renderAccount();
  const commands = await chrome.commands.getAll();
  $("shortcut").textContent = shortcutLabel(commands);
}

async function save(e: Event) {
  e.preventDefault();
  const input = $<HTMLInputElement>("instance");
  status("Checking…");
  const r = await checkInstance(fetch, input.value);
  if (!r.ok) {
    input.setAttribute("aria-invalid", "true");
    status(
      r.error === "invalid"
        ? "Enter a valid URL."
        : "Can't reach that server. Check the URL, or its EXTENSION_ORIGINS allow-list.",
      "danger",
    );
    return;
  }
  input.removeAttribute("aria-invalid");
  input.value = r.instanceUrl;
  const before = (await getConfig(storage)).instanceUrl;
  await setConfig(storage, { instanceUrl: r.instanceUrl, pbUrl: r.pbUrl });
  // A session belongs to one server; switching servers signs you out.
  if (before !== r.instanceUrl) await clearSession(storage);
  await renderAccount();
  status("Connected ✓");
}

$("server").addEventListener("submit", (e) => void save(e));
$("signout").addEventListener("click", async () => {
  await clearSession(storage);
  await renderAccount();
  status("Signed out.");
});
$("change-shortcut").addEventListener(
  "click",
  () => void chrome.tabs.create({ url: "chrome://extensions/shortcuts" }),
);

void load();
