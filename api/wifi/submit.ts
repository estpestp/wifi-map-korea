import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSessionToken } from "../_auth.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "요청 방식이 올바르지 않습니다." });
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host && new URL(origin).host !== host) return res.status(403).json({ error: "허용되지 않은 요청입니다." });

  const sessionToken = getSessionToken(req);
  if (!sessionToken) return res.status(401).json({ error: "Google 로그인이 필요합니다." });

  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return res.status(500).json({ error: "데이터베이스 설정을 찾을 수 없습니다." });

  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body ?? {};
  const required = ["ssid", "place_name", "address", "latitude", "longitude", "security_type"];
  if (required.some((field) => body[field] === undefined || body[field] === null || body[field] === "")) {
    return res.status(400).json({ error: "필수 입력값을 확인해 주세요." });
  }

  try {
    const response = await fetch(`${url}/rest/v1/rpc/submit_wifi_network`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({
        session_token: sessionToken,
        p_ssid: String(body.ssid),
        p_place_name: String(body.place_name),
        p_address: String(body.address),
        p_latitude: Number(body.latitude),
        p_longitude: Number(body.longitude),
        p_security_type: String(body.security_type),
        p_description: String(body.description ?? ""),
        p_wifi_password: String(body.wifi_password ?? ""),
        p_public_guest: body.public_guest === true
      })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const message = data?.message ?? data?.hint ?? "";
      if (response.status === 401 || String(message).includes("UNAUTHENTICATED") || String(message).includes("SESSION_EXPIRED")) {
        return res.status(401).json({ error: "로그인 세션이 만료됐습니다. 다시 로그인해 주세요." });
      }
      if (String(message).includes("PUBLIC_GUEST_CONFIRMATION_REQUIRED")) return res.status(400).json({ error: "공개 게스트 Wi-Fi인지 확인해 주세요." });
      return res.status(400).json({ error: "등록 정보를 저장하지 못했습니다. 입력값을 확인해 주세요." });
    }
    return res.status(201).json({ ok: true, id: data });
  } catch {
    return res.status(500).json({ error: "서버와 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." });
  }
}
