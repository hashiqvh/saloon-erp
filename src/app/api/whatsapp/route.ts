import { validSignature, enqueueWhatsApp } from "@/lib/whatsapp";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  if (
    process.env.WHATSAPP_VERIFY_TOKEN &&
    q.get("hub.mode") === "subscribe" &&
    q.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN
  )
    return new Response(q.get("hub.challenge") ?? "");
  return new Response("Verification failed", { status: 403 });
}
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 1024 * 1024)
    return new Response("Too large", { status: 413 });
  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > 1024 * 1024)
    return new Response("Too large", { status: 413 });
  if (
    !validSignature(
      raw,
      request.headers.get("x-hub-signature-256"),
      process.env.WHATSAPP_APP_SECRET,
    )
  )
    return new Response("Invalid signature", { status: 401 });
  let body: unknown;
  try {
    body = JSON.parse(raw.toString("utf8"));
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  try {
    await enqueueWhatsApp(body);
    return Response.json({ received: true });
  } catch {
    return new Response("Message queue unavailable", { status: 503 });
  }
}
