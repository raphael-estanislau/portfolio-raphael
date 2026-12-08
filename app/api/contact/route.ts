import nodemailer from "nodemailer";
import { PROFILE } from "@/lib/content";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const fields = await request.json().catch(() => null);
  const name = fields?.name;
  const email = fields?.email;
  const message = fields?.message;
  if (typeof name !== "string" || !name.trim() || name.length > 100 ||
      typeof message !== "string" || !message.trim() || message.length > 500 ||
      typeof email !== "string" || email.length > 254 || !/^[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]+$/.test(email)) {
    return new Response(null, { status: 400 });
  }
  const password = process.env.ICLOUD_APP_PASSWORD;
  if (!password) return new Response(null, { status: 503 });
  const transport = nodemailer.createTransport({
    host: "smtp.mail.me.com", port: 587, secure: false, requireTLS: true,
    auth: { user: PROFILE.email, pass: password },
    connectionTimeout: 7000, greetingTimeout: 7000, socketTimeout: 10000,
  });
  try {
    const result = await transport.sendMail({
      from: PROFILE.email, to: PROFILE.email,
      replyTo: { name: "", address: email },
      subject: "Recado pelo portfólio",
      text: `${name}\n${email}\n\n${message}`,
    });
    return new Response(null, { status: result.accepted.length ? 204 : 502 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
