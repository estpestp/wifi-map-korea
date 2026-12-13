import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomBytes } from "node:crypto";
import { setOAuthStateCookie } from "../_auth.js";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(500).send("Google 로그인 설정이 완료되지 않았습니다.");

  const state = randomBytes(32).toString("base64url");
  setOAuthStateCookie(res, state);

  const redirectUri = "https://wifi-map-korea-blackcode5.vercel.app/api/auth/google/callback";
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account"
  });

  return res.redirect(302, "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString());
}
