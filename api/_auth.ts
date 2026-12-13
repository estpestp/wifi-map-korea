import { createHmac, timingSafeEqual } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";

export type SessionUser = {
  sub: string;
  email: string;
  name: string;
  picture: string;
  exp: number;
};

const SESSION_COOKIE = "wifi_map_session";

function sessionSecret() {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (!secret) throw new Error("AUTH_SESSION_SECRET is not configured");
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function cookieValue(req: VercelRequest, name: string) {
  const cookieHeader = req.headers.cookie;
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join(";") : cookieHeader ?? "";
  const item = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : "";
}

function appendCookie(res: VercelResponse, cookie: string) {
  const current = res.getHeader("Set-Cookie");
  const values = Array.isArray(current) ? current.map(String) : current ? [String(current)] : [];
  res.setHeader("Set-Cookie", [...values, cookie]);
}

export function setSessionCookie(res: VercelResponse, user: Omit<SessionUser, "exp">) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 })).toString("base64url");
  const value = payload + "." + sign(payload);
  appendCookie(res, `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`);
}

export function clearSessionCookie(res: VercelResponse) {
  appendCookie(res, `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

export function getSessionToken(req: VercelRequest): string | null {
  const token = cookieValue(req, SESSION_COOKIE);
  if (!token || !getSessionUser(req)) return null;
  return token;
}

export function getSessionUser(req: VercelRequest): SessionUser | null {
  try {
    const value = cookieValue(req, SESSION_COOKIE);
    const [payload, signature] = value.split(".");
    if (!payload || !signature) return null;
    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser;
    if (!user.sub || !user.email || !user.exp || user.exp <= Math.floor(Date.now() / 1000)) return null;
    return user;
  } catch {
    return null;
  }
}

export function clearOAuthStateCookie(res: VercelResponse) {
  appendCookie(res, "wifi_map_oauth_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
}

export function setOAuthStateCookie(res: VercelResponse, state: string) {
  appendCookie(res, `wifi_map_oauth_state=${encodeURIComponent(state)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
}

export function getOAuthState(req: VercelRequest) {
  return cookieValue(req, "wifi_map_oauth_state");
}
