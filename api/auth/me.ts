import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSessionUser } from "../_auth.js";

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ authenticated: false });
  return res.status(200).json({
    authenticated: true,
    user: { email: user.email, name: user.name, picture: user.picture }
  });
}
