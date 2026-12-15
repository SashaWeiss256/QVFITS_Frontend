import process from "node:process";
import { handleVeeRequest } from "../../server/vee.js";

// POST /ai/vee  { message, history: { role: "user" | "model", text }[], shopper?: { name, size, lastProductId } }
// Vee's optional AI replies. Set GEMINI_API_KEY (no VITE_ prefix) in Netlify:
// Site configuration > Environment variables. Without it this answers 503 and
// the chat keeps using Vee's own rules.
export default async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { status, data } = await handleVeeRequest(body, process.env.GEMINI_API_KEY);
  return Response.json(data, { status });
};

// Not under /api: the dev server already sends /api to the shop's backend.
export const config = { path: "/ai/vee" };
