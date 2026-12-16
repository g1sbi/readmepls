// Thin browser shell: real chrome.* APIs in, controller + renderer do the rest.
import { makePb } from "./auth.js";
import type { StorageArea } from "./config.js";
import { createPopup } from "./popup-controller.js";
import { render } from "./render.js";
import { view } from "./view.js";

const storage: StorageArea = {
  get: (keys) => chrome.storage.local.get(keys),
  set: (items) => chrome.storage.local.set(items),
};

const root = document.getElementById("root")!;

const popup = createPopup({
  storage,
  fetch: (...args) => fetch(...args),
  activeTab: async () => {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    return {
      title: tab?.title ?? "",
      url: tab?.url ?? "",
      favIconUrl: tab?.favIconUrl,
    };
  },
  makePb,
  openTab: (url) => void chrome.tabs.create({ url }),
  openOptions: () => void chrome.runtime.openOptionsPage(),
  close: () => window.close(),
  onState: (s) => {
    const host = popup.instanceHost();
    render(
      root,
      view(s, { instanceHost: host }),
      (a, form) => void popup.dispatch(a, form),
      host,
    );
  },
});

document
  .getElementById("settings")!
  .addEventListener("click", () => void popup.dispatch("openOptions"));

void popup.boot();
