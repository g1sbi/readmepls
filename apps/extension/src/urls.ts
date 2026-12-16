import { trimTrailingSlash } from "./capture-client.js";

/** Where an article opens in the web app. */
export function articleUrl(instance: string, id: string): string {
  return `${trimTrailingSlash(instance)}/read/${encodeURIComponent(id)}`;
}

/** The web app's login page, opened on the create-account side. */
export function signupUrl(instance: string): string {
  return `${trimTrailingSlash(instance)}/login?mode=signup`;
}

/** Short label for a page: the hostname, or scheme + host for browser pages. */
export function hostOf(url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "";
  }
  if (u.protocol === "http:" || u.protocol === "https:") return u.hostname;
  return `${u.protocol}//${u.host}`.replace(/\/+$/, "");
}
