import PocketBase from "pocketbase";

export interface PbClient {
  authStore: {
    token: string;
    isValid: boolean;
    model: { email?: string } | null;
    save(token: string, model: unknown): void;
    clear(): void;
  };
  collection(name: string): {
    authWithPassword(
      email: string,
      password: string,
    ): Promise<{ token: string }>;
    authRefresh(): Promise<unknown>;
  };
}

export function makePb(pbUrl: string): PbClient {
  return new PocketBase(pbUrl) as unknown as PbClient;
}

/** Sign in against PocketBase; return the session JWT and the account email. */
export async function login(
  pb: PbClient,
  email: string,
  password: string,
): Promise<{ token: string; email: string }> {
  await pb.collection("users").authWithPassword(email, password);
  return {
    token: pb.authStore.token,
    email: pb.authStore.model?.email || email,
  };
}

export type AuthFailure = "rejected" | "unreachable";

/** Did the server say no (bad credentials / dead token), or not answer at all?
 *  PocketBase errors carry the HTTP status; 0 means no response. */
export function authFailure(e: unknown): AuthFailure {
  const status = (e as { status?: unknown } | null)?.status;
  return typeof status === "number" && [400, 401, 403, 404].includes(status)
    ? "rejected"
    : "unreachable";
}

export type TokenCheck =
  | { kind: "valid"; token: string }
  | { kind: "none" }
  | { kind: "rejected" }
  | { kind: "unreachable" };

/** Refresh a stored JWT. A refresh issues a new token, which the caller must
 *  store, or the session lapses when the original expires. */
export async function checkToken(
  pb: PbClient,
  token: string,
): Promise<TokenCheck> {
  if (!token) return { kind: "none" };
  pb.authStore.save(token, null);
  try {
    await pb.collection("users").authRefresh();
    return pb.authStore.isValid
      ? { kind: "valid", token: pb.authStore.token }
      : { kind: "rejected" };
  } catch (e) {
    pb.authStore.clear();
    return { kind: authFailure(e) };
  }
}
