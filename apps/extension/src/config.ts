export interface StorageArea {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface ExtConfig {
  instanceUrl: string;
  pbUrl: string;
}

export const DEFAULT_INSTANCE_URL = "https://app.readmepls.com";

export async function getConfig(storage: StorageArea): Promise<ExtConfig> {
  const raw = await storage.get(["instanceUrl", "pbUrl"]);
  const instanceUrl =
    typeof raw.instanceUrl === "string" && raw.instanceUrl
      ? raw.instanceUrl
      : DEFAULT_INSTANCE_URL;
  const pbUrl = typeof raw.pbUrl === "string" ? raw.pbUrl : "";
  return { instanceUrl, pbUrl };
}

export async function setConfig(
  storage: StorageArea,
  cfg: Partial<ExtConfig>,
): Promise<void> {
  await storage.set({ ...cfg });
}

export interface Session {
  token: string;
  email: string;
}

export async function getSession(storage: StorageArea): Promise<Session> {
  const raw = await storage.get(["token", "email"]);
  return {
    token: typeof raw.token === "string" ? raw.token : "",
    email: typeof raw.email === "string" ? raw.email : "",
  };
}

export async function setSession(
  storage: StorageArea,
  s: Session,
): Promise<void> {
  await storage.set({ token: s.token, email: s.email });
}

export async function clearSession(storage: StorageArea): Promise<void> {
  await setSession(storage, { token: "", email: "" });
}
