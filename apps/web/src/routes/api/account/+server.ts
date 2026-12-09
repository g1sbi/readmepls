import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";

// Matches the attributes hooks.server.ts writes via authStore.exportToCookie,
// so the browser replaces (rather than shadows) the existing cookie.
const CLEARED_AUTH_COOKIE =
  "pb_auth=; Path=/; Max-Age=0; Secure; SameSite=Strict";

export const DELETE: RequestHandler = async ({ locals }) => {
  if (!locals.userId) throw error(401, "unauthenticated");
  // Deleting an account is a cookie-session action only; extension tokens can't.
  if (locals.viaBearer) throw error(403, "forbidden");

  try {
    await locals.pb.collection("users").delete(locals.userId);
  } catch (e) {
    console.error("account delete failed", e);
    return json(
      { error: "Couldn't delete your account. Try again." },
      { status: 500 },
    );
  }

  // Empty the store so hooks.server.ts doesn't re-set a live cookie on the way out.
  locals.pb.authStore.clear();
  return new Response(null, {
    status: 204,
    headers: { "set-cookie": CLEARED_AUTH_COOKIE },
  });
};
