import type { VercelRequest, VercelResponse } from "@vercel/node";
import { OAuth2Client } from "google-auth-library";
import { clearOAuthStateCookie, getOAuthState, setSessionCookie } from "../../_auth.js";

const redirectUri = "https://wifi-map-korea-blackcode5.vercel.app/api/auth/google/callback";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const returnedState = typeof req.query.state === "string" ? req.query.state : "";
  const expectedState = getOAuthState(req);

  if (req.query.error || !code || !returnedState || !expectedState || returnedState !== expectedState) {
    clearOAuthStateCookie(res);
    return res.redirect(302, "/?login=failed");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !process.env.AUTH_SESSION_SECRET) {
    clearOAuthStateCookie(res);
    return res.status(500).send("로그인 서버 설정이 완료되지 않았습니다.");
  }

  try {
    const client = new OAuth2Client(clientId, clientSecret, redirectUri);
    const { tokens } = await client.getToken({ code, redirect_uri: redirectUri });
    if (!tokens.id_token) throw new Error("Google did not return an ID token");

    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      throw new Error("Google account email is not verified");
    }

    setSessionCookie(res, {
      sub: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email,
      picture: payload.picture ?? ""
    });
    clearOAuthStateCookie(res);
    return res.redirect(302, "/?login=success");
  } catch (error) {
    console.error("Google OAuth callback failed:", error instanceof Error ? error.message : "unknown error");
    clearOAuthStateCookie(res);
    return res.redirect(302, "/?login=failed");
  }
}
