import { hasMarker } from "$lib/extension/detect.js";

let installed = $state(false);

export const extensionStore = {
  get installed() {
    return installed;
  },
};

let observer: MutationObserver | undefined;

/** Wire detection once on the client. The extension's content script stamps its
 *  marker at document_start, so it is normally there already; watching covers a
 *  script that runs late. */
export function initExtensionDetection(): void {
  if (typeof document === "undefined" || installed) return;
  if (hasMarker(document)) {
    installed = true;
    return;
  }
  observer?.disconnect();
  observer = new MutationObserver(() => {
    if (!hasMarker(document)) return;
    installed = true;
    observer?.disconnect();
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-readmepls-extension"],
  });
}

/** Test seam: restore the pre-detection state between cases. */
export function resetExtensionDetection(): void {
  observer?.disconnect();
  installed = false;
}

/** Whether to pitch the extension: SaaS only, and only until it's detected. */
export function showsExtensionPitch(selfHosted: boolean): boolean {
  return !selfHosted && !installed;
}
