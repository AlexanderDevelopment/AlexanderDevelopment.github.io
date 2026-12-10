import page from "./compose.html";
import css from "./mail.css";
import script from "./compose-js.txt";
import PostalMime from "postal-mime";
import { htmlToText } from "./node_modules/postal-mime/dist/esm/text-format.js";

const OWNER = "alexander.gamedev34@gmail.com";
const SENDER = "alex@mercygames.studio";
const ORIGIN = "https://mail.mercygames.studio";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const address =
  /^[^\s@,;<>:"()\\[\]\x00-\x1f\x7f]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
const folderNames = ["inbox", "sent", "drafts", "trash"];
const files = new Map([
  ["/", [page, "text/html"]],
  ["/mail.css", [css, "text/css"]],
  ["/compose.js", [script, "text/javascript"]]
]);
const actions = new Set(["/api/list", "/api/open", "/api/save", "/api/move", "/send", "/status"]);
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src https://mercygames.studio; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};
const json = (data, status = 200) => Response.json(data, { headers, status });
const error = (message, status = 400) => json({ message }, status);
const conflict = () => error("Письмо изменилось. Открой его заново, чтобы увидеть сохранённую версию.", 409);
const missing = () => error("Письмо не найдено.", 404);
const box = (env) => env.OUTBOX.get(env.OUTBOX.idFromName("owner"));
const validId = (id) => typeof id === "string" && uuid.test(id);

function outcome(state) {
  const messages = {
    accepted: "Письмо отправлено.",
    rejected: "Cloudflare отклонил отправку. Черновик сохранён.",
    unknown: "Отправка пока не подтверждена. Проверь статус перед повторной отправкой.",
    missing: "Записи об отправке пока нет."
  };
  return json(
    { state, message: messages[state] },
    { accepted: 200, rejected: 422, unknown: 409, missing: 404 }[state]
  );
}

async function readJson(request) {
  if (!request.body) throw new Error("Missing body");
  let length = 0;
  const limited = request.body.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        length += chunk.byteLength;
        if (length > 192000) throw new Error("Input too long");
        controller.enqueue(chunk);
      }
    })
  );
  const data = await new Response(limited).json();
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Expected object");
  return data;
}

function validFields(data, sending) {
  if (
    typeof data.to !== "string" ||
    typeof data.subject !== "string" ||
    typeof data.body !== "string" ||
    data.to.length > 254 ||
    data.subject.length > 200 ||
    data.body.length > 30000 ||
    /[\x00-\x1f\x7f]/.test(data.to + data.subject)
  )
    return false;
  return !sending || (address.test(data.to.trim()) && data.subject.trim() && data.body.trim());
}

function messageIds(value) {
  return (String(value || "").match(/<[^\s<>\x00-\x1f\x7f]{1,250}>/g) || []).slice(-15);
}

async function incomingView(bytes, fallback) {
  let parsed = {};
  // Keep the entire original even when a large or malformed MIME message cannot be previewed.
  const partial = bytes.byteLength > 6 * 1024 * 1024;
  const previewBytes = partial ? bytes.slice(0, 512 * 1024) : bytes;
  try {
    parsed = await PostalMime.parse(previewBytes, { forceRfc822Attachments: true, maxPartCount: 1500 });
  } catch {
    console.warn("Inbound preview unavailable");
  }
  const sender = parsed.from?.address || fallback.get("from") || "";
  const text = parsed.text || (parsed.html ? htmlToText(parsed.html) : "");
  const preview =
    text.slice(0, 180000) +
    (partial || text.length > 180000 ? "\n\nПолная версия доступна в оригинале письма." : "");
  const mid = messageIds(parsed.messageId || fallback.get("mid"))[0] || "";
  const replyTo = parsed.replyTo?.find((item) => address.test(item.address || ""))?.address || sender;
  const names = (parsed.attachments || []).slice(0, 100).map((a) => (a.filename || "Вложение").slice(0, 200));
  // Transport headers may change on retry. The MIME body still identifies distinct messages sharing a Message-ID.
  const raw = new Uint8Array(bytes);
  let start = 0;
  for (let i = 0; i < Math.min(raw.length - 1, 262144); i++) {
    if (raw[i] === 10 && raw[i + 1] === 10) {
      start = i + 2;
      break;
    }
    if (raw[i] === 10 && raw[i + 1] === 13 && raw[i + 2] === 10) {
      start = i + 3;
      break;
    }
  }
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", raw.subarray(start)));
  const subject = (parsed.subject || fallback.get("subject") || "").slice(0, 1000);
  const key = JSON.stringify([
    sender.slice(0, 320),
    mid,
    parsed.date || fallback.get("date"),
    subject,
    Array.from(digest).join(".")
  ]);
  return {
    sender: sender.slice(0, 320),
    name: (parsed.from?.name || "").slice(0, 400),
    to: SENDER,
    subject,
    body: preview || "Текст для просмотра отсутствует. Скачай оригинал письма.",
    mid,
    refs: messageIds(parsed.references).join(" "),
    replyTo: replyTo.slice(0, 320),
    names: JSON.stringify(names),
    key
  };
}

export class Outbox {
  constructor(ctx, env) {
    this.env = env;
    this.storage = ctx.storage;
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS sends (id TEXT PRIMARY KEY, state TEXT NOT NULL, created INTEGER NOT NULL)"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS mail (id TEXT PRIMARY KEY, kind TEXT NOT NULL, trash INTEGER DEFAULT 0, unread INTEGER DEFAULT 0, stamp INTEGER NOT NULL, version INTEGER DEFAULT 1, sender TEXT NOT NULL, name TEXT DEFAULT '', recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, replyTo TEXT DEFAULT '', mid TEXT DEFAULT '', refs TEXT DEFAULT '', parent TEXT DEFAULT '', attempt TEXT DEFAULT '', names TEXT DEFAULT '[]', inboundKey TEXT UNIQUE)"
    );
    this.sql.exec("CREATE INDEX IF NOT EXISTS mail_folder ON mail(trash, kind, stamp DESC, id DESC)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS mail_trash ON mail(trash, stamp DESC, id DESC)");
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS originals (id TEXT, part INTEGER, data BLOB, PRIMARY KEY(id,part))"
    );
  }
  row(id) {
    return this.sql.exec("SELECT * FROM mail WHERE id=?", id).toArray()[0];
  }
  prior(id) {
    return this.sql.exec("SELECT state FROM sends WHERE id=?", id).toArray()[0]?.state;
  }

  async receive(request, url) {
    const bytes = await request.arrayBuffer();
    const m = await incomingView(bytes, url.searchParams);
    this.storage.transactionSync(() => {
      if (this.sql.exec("SELECT id FROM mail WHERE inboundKey=?", m.key).toArray().length) return;
      const id = crypto.randomUUID();
      this.sql.exec(
        "INSERT INTO mail(id,kind,unread,stamp,sender,name,recipient,subject,body,replyTo,mid,refs,names,inboundKey) VALUES(?,'inbox',1,?,?,?,?,?,?,?,?,?,?,?)",
        id,
        Date.now(),
        m.sender,
        m.name,
        m.to,
        m.subject,
        m.body,
        m.replyTo,
        m.mid,
        m.refs,
        m.names,
        m.key
      );
      for (let offset = 0; offset < bytes.byteLength; offset += 256 * 1024) {
        this.sql.exec(
          "INSERT INTO originals VALUES(?,?,?)",
          id,
          offset / (256 * 1024),
          bytes.slice(offset, offset + 256 * 1024)
        );
      }
    });
    return json({ ok: true });
  }

  original(id) {
    if (!validId(id) || this.row(id)?.kind !== "inbox") return missing();
    const sql = this.sql;
    let part = 0;
    const stream = new ReadableStream({
      pull(controller) {
        const row = sql.exec("SELECT data FROM originals WHERE id=? AND part=?", id, part++).toArray()[0];
        if (row) controller.enqueue(new Uint8Array(row.data));
        else controller.close();
      }
    });
    return new Response(stream, {
      headers: {
        ...headers,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="message.eml"'
      }
    });
  }

  list(data) {
    if (!folderNames.includes(data.folder)) return error("Неизвестная папка.");
    const cursor = data.cursor;
    if (cursor && (!Number.isSafeInteger(cursor.stamp) || !validId(cursor.id)))
      return error("Некорректная страница.");
    const filter = data.folder === "trash" ? "trash=1" : "trash=0 AND kind=?";
    const args = data.folder === "trash" ? [] : [data.folder];
    const rows = this.sql
      .exec(
        "SELECT id,kind,trash,unread,stamp,sender,name,recipient,subject,substr(body,1,100) AS snippet FROM mail WHERE " +
          filter +
          (cursor ? " AND (stamp,id)<(?,?)" : "") +
          " ORDER BY stamp DESC,id DESC LIMIT 51",
        ...args,
        ...(cursor ? [cursor.stamp, cursor.id] : [])
      )
      .toArray();
    const counts = { inbox: 0, sent: 0, drafts: 0, trash: 0 };
    for (const r of this.sql
      .exec(
        "SELECT CASE WHEN trash=1 THEN 'trash' ELSE kind END AS folder,COUNT(*) AS n FROM mail GROUP BY 1"
      )
      .toArray())
      counts[r.folder] = r.n;
    const next = rows.length > 50 ? { stamp: rows[49].stamp, id: rows[49].id } : null;
    return json({ rows: rows.slice(0, 50), counts, next });
  }

  save(data) {
    if (!validId(data.id) || !validFields(data, false) || !Number.isSafeInteger(data.version))
      return error("Проверь поля черновика.");
    const existing = this.row(data.id);
    if (existing) {
      if (existing.kind !== "drafts" || existing.trash || existing.attempt) return conflict();
      if (existing.recipient === data.to && existing.subject === data.subject && existing.body === data.body)
        return json({ version: existing.version });
      if (data.version !== existing.version) return conflict();
      this.sql.exec(
        "UPDATE mail SET recipient=?,subject=?,body=?,stamp=?,version=version+1 WHERE id=?",
        data.to,
        data.subject,
        data.body,
        Date.now(),
        data.id
      );
      return json({ version: existing.version + 1 });
    }
    if (data.version !== 0 || (data.parent && (!validId(data.parent) || !this.row(data.parent))))
      return conflict();
    this.sql.exec(
      "INSERT INTO mail(id,kind,stamp,sender,recipient,subject,body,parent) VALUES(?,'drafts',?,?,?,?,?,?)",
      data.id,
      Date.now(),
      SENDER,
      data.to,
      data.subject,
      data.body,
      data.parent || ""
    );
    return json({ version: 1 });
  }

  async send(data) {
    if (!validId(data.requestId)) return error("Некорректный номер отправки.");
    const previous = this.prior(data.requestId);
    if (previous) return outcome(previous);
    if (!this.env.EMAIL) return error("Отправка пока недоступна.", 503);
    const id = data.id ?? data.requestId;
    if (!validId(id)) return error("Некорректный черновик.");
    let row = this.row(id);
    if (!data.id && !row) {
      if (!validFields(data, true)) return error("Проверь адрес, тему и текст письма.");
      this.save({ ...data, id, version: 0, parent: "" });
      row = this.row(id);
    }
    if (
      !row ||
      row.kind !== "drafts" ||
      row.trash ||
      row.attempt ||
      (data.id && row.version !== data.version)
    )
      return conflict();
    if (!validFields({ to: row.recipient, subject: row.subject, body: row.body }, true))
      return error("Проверь адрес, тему и текст письма.");
    const payload = { from: SENDER, to: row.recipient.trim(), subject: row.subject.trim(), text: row.body };
    const parent = row.parent && this.row(row.parent);
    if (parent?.mid)
      payload.headers = {
        "In-Reply-To": parent.mid,
        References: messageIds(parent.refs + " " + parent.mid).join(" ")
      };
    this.storage.transactionSync(() => {
      this.sql.exec("INSERT INTO sends VALUES(?,'unknown',?)", data.requestId, Date.now());
      this.sql.exec("UPDATE mail SET attempt=? WHERE id=?", data.requestId, id);
    });
    let result;
    try {
      result = await this.env.EMAIL.send(payload);
    } catch (err) {
      const code = String(err?.code || "");
      console.warn("Email Sending failed", /^E_[A-Z_]{1,64}$/.test(code) ? code : "unconfirmed");
      if (
        /^E_(SENDER|RECIPIENT|HEADER|INVALID|DOMAIN|QUOTA|RATE|SUPPRESS|DESTINATION|ADDRESS|SUBJECT|MISSING|UNVERIFIED|UNAUTHORIZED|FORBIDDEN|LIMIT|NO_RECIPIENT|BODY|DAILY|FREE_PLAN|NOT_ALLOWED)/.test(
          code
        )
      ) {
        this.storage.transactionSync(() => {
          this.sql.exec("UPDATE sends SET state='rejected' WHERE id=?", data.requestId);
          this.sql.exec("UPDATE mail SET attempt='' WHERE id=?", id);
        });
        return outcome("rejected");
      }
      return outcome("unknown");
    }
    if (!result?.messageId) return outcome("unknown");
    const mid = messageIds("<" + String(result.messageId).replace(/^<|>$/g, "") + ">")[0] || "";
    this.storage.transactionSync(() => {
      this.sql.exec("UPDATE sends SET state='accepted' WHERE id=?", data.requestId);
      this.sql.exec(
        "UPDATE mail SET kind='sent',stamp=?,version=version+1,mid=?,refs=?,attempt='' WHERE id=?",
        Date.now(),
        mid,
        payload.headers?.References || "",
        id
      );
    });
    return outcome("accepted");
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/receive") return this.receive(request, url);
    if (url.pathname === "/original") return this.original(url.searchParams.get("id"));
    const data = await request.json();
    switch (url.pathname) {
      case "/api/list":
        return this.list(data);
      case "/api/save":
        return this.save(data);
      case "/send":
        return this.send(data);
      case "/status":
        return validId(data.requestId)
          ? outcome(this.prior(data.requestId) || "missing")
          : error("Некорректный номер отправки.");
    }
    if (!validId(data.id)) return missing();
    const row = this.row(data.id);
    if (!row) return missing();
    if (url.pathname === "/api/move") {
      if (row.attempt || row.version !== data.version || typeof data.trash !== "boolean") return conflict();
      this.sql.exec("UPDATE mail SET trash=?,version=version+1 WHERE id=?", Number(data.trash), data.id);
      return json({ ok: true });
    }
    if (url.pathname !== "/api/open") return missing();
    if (row.unread) this.sql.exec("UPDATE mail SET unread=0 WHERE id=?", row.id);
    const { inboundKey, ...visible } = row;
    return json({ ...visible, unread: 0, names: JSON.parse(row.names) });
  }
}

export default {
  async email(message, env) {
    if (message.to.toLowerCase() !== SENDER) {
      message.setReject("Unknown mailbox");
      return;
    }
    const params = new URLSearchParams({
      from: message.from,
      subject: (message.headers.get("subject") || "").slice(0, 1000),
      mid: (message.headers.get("message-id") || "").slice(0, 300),
      date: (message.headers.get("date") || "").slice(0, 120)
    });
    // Both destinations are independent. If forwarding succeeds, a storage failure must never swallow the Gmail copy.
    const archive = async () => {
      const response = await box(env).fetch("https://mailbox/receive?" + params, {
        method: "POST",
        body: message.raw,
        duplex: "half"
      });
      if (!response.ok) throw new Error("Inbox write failed");
    };
    const results = await Promise.allSettled([archive(), message.forward(OWNER)]);
    if (results.some((r) => r.status === "rejected"))
      throw new Error("Mailbox archive or Gmail forwarding failed");
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.origin !== ORIGIN) return missing();
    const identity = await ctx.access?.getIdentity();
    if (identity?.email?.toLowerCase() !== OWNER) return error("Войди через разрешённый аккаунт.", 403);
    if (request.method === "GET" && files.has(url.pathname)) {
      const [contents, type] = files.get(url.pathname);
      return new Response(contents, { headers: { ...headers, "Content-Type": type + "; charset=utf-8" } });
    }
    if (request.method === "GET" && url.pathname === "/original")
      return box(env).fetch("https://mailbox/original" + url.search);
    if (!actions.has(url.pathname)) return missing();
    if (request.method !== "POST") return error("Требуется POST.", 405);
    if (
      request.headers.get("Origin") !== ORIGIN ||
      request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json"
    )
      return error("Открой письмо в почтовом ящике.", 403);
    let data;
    try {
      data = await readJson(request);
    } catch {
      return error("Не удалось прочитать запрос.");
    }
    return box(env).fetch("https://mailbox" + url.pathname, { method: "POST", body: JSON.stringify(data) });
  }
};
