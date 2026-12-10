import page from "./compose.html";
import css from "./mail.css";
import script from "./compose-js.txt";

const OWNER = "alexander.gamedev34@gmail.com";
const SENDER = "alex@mercygames.studio";
const ORIGIN = "https://mail.mercygames.studio";
const MAX_BYTES = 192_000;
const messages = {
  accepted: "Почтовый сервис принял письмо к отправке.",
  rejected: "Почтовый сервис отклонил письмо. Проверь адрес получателя и настройки SMTP2GO.",
  unknown: "Статус отправки пока неизвестен. Проверь журнал SMTP2GO перед повторной отправкой."
};
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src https://mercygames.studio; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};

function feedback(state, status, message = messages[state]) {
  return Response.json({ state, message }, { status, headers });
}

async function readMessage(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BYTES) {
      await reader.cancel();
      throw new Error("Body exceeds limit");
    }
    text += decoder.decode(value, { stream: true });
  }
  const data = JSON.parse(text + decoder.decode());
  if (!data || !["to", "subject", "body", "requestId"].every(key => typeof data[key] === "string")) {
    throw new Error("Expected message fields");
  }
  const to = data.to.trim();
  const subject = data.subject.trim();
  const address = /^[^\s@,;<>:"()\\[\]\x00-\x1f\x7f]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(data.requestId) || !address.test(to) || to.length > 254 ||
      !subject || subject.length > 200 || /[\x00-\x1f\x7f]/.test(subject) ||
      !data.body.trim() || data.body.length > 30000) {
    throw new Error("Invalid message fields");
  }
  return { requestId: data.requestId, to, subject, body: data.body };
}

async function submit(message, apiKey) {
  try {
    const response = await fetch("https://api.smtp2go.com/v3/email/send", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json", "X-Smtp2go-Api-Key": apiKey },
      body: JSON.stringify({
        sender: SENDER, to: [message.to], subject: message.subject, text_body: message.body
      })
    });
    if (response.status >= 400 && response.status < 500) return "rejected";
    if (!response.ok) return "unknown";
    const { data } = await response.json();
    if (data?.succeeded === 1 && data.failed === 0) return "accepted";
    if (data?.failed === 1 && !data.succeeded) return "rejected";
  } catch {
    console.warn("Mail provider outcome could not be confirmed");
  }
  return "unknown";
}

// A single owner can retry after losing a response. Persist only the UUID and status.
export class Outbox {
  constructor(ctx, env) {
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS sends (id TEXT PRIMARY KEY, state TEXT NOT NULL, created INTEGER NOT NULL)");
  }

  async fetch(request) {
    const message = await request.json();
    const now = Date.now();
    this.sql.exec("DELETE FROM sends WHERE created < ?", now - 7 * 86400000);
    const previous = this.sql.exec("SELECT state FROM sends WHERE id = ?", message.requestId).toArray()[0];
    if (previous) return feedback(previous.state, previous.state === "accepted" ? 200 : 409);
    if (new URL(request.url).pathname === "/status") {
      return feedback("missing", 404, "Записи об отправке нет. Нажми «Отправить», если письмо ещё нужно.");
    }

    // Reserve synchronously before contacting the provider. Its API has no idempotency key.
    this.sql.exec("INSERT INTO sends VALUES (?, 'unknown', ?)", message.requestId, now);
    const state = await submit(message, this.env.SMTP2GO_API_KEY);
    this.sql.exec("UPDATE sends SET state = ? WHERE id = ?", state, message.requestId);
    return feedback(state, state === "accepted" ? 200 : 502);
  }
}

const files = new Map([
  ["/", [page, "text/html"]],
  ["/mail.css", [css, "text/css"]],
  ["/compose.js", [script, "text/javascript"]]
]);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.origin !== ORIGIN) return new Response("Not found", { status: 404, headers });
    const identity = await ctx.access?.getIdentity();
    if (identity?.email?.toLowerCase() !== OWNER) {
      return feedback("forbidden", 403, "Войди через разрешённый аккаунт.");
    }
    if (request.method === "GET" && files.has(url.pathname)) {
      const [contents, type] = files.get(url.pathname);
      return new Response(contents, { headers: { ...headers, "Content-Type": type + "; charset=utf-8" } });
    }
    if (!["/send", "/status"].includes(url.pathname)) return new Response("Not found", { status: 404, headers });
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { ...headers, Allow: "POST" } });
    if (request.headers.get("Origin") !== ORIGIN ||
        request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return feedback("invalid", 403, "Отправляй письма через форму на этой странице.");
    }
    if (!env.SMTP2GO_API_KEY) return feedback("unavailable", 503, "Отправка пока не подключена.");
    let message;
    try {
      message = await readMessage(request);
    } catch {
      return feedback("invalid", 400, "Проверь адрес, тему и текст письма.");
    }
    const outbox = env.OUTBOX.get(env.OUTBOX.idFromName("owner"));
    return outbox.fetch("https://outbox" + url.pathname, { method: "POST", body: JSON.stringify(message) });
  }
};
