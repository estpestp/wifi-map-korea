import type { VercelRequest, VercelResponse } from "@vercel/node";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "요청 방식이 올바르지 않습니다." });
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const wifiId = typeof req.body?.wifiId === "string" ? req.body.wifiId : "";
  if (!url || !key) return res.status(500).json({ error: "데이터베이스 설정을 찾을 수 없습니다." });
  if (!/^[0-9a-f-]{36}$/i.test(wifiId)) return res.status(400).json({ error: "Wi-Fi 정보가 올바르지 않습니다." });
  try {
    const response = await fetch(`${url}/rest/v1/rpc/get_wifi_password`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ wifi_id: wifiId })
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) return res.status(404).json({ error: "비밀번호를 확인할 수 없습니다." });
    return res.status(200).json({ password: data ?? "" });
  } catch {
    return res.status(500).json({ error: "서버와 연결하지 못했습니다." });
  }
}
