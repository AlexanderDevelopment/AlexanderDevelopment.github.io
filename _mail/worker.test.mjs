import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

registerHooks({
  load(url, context, next) {
    if (!/\.(css|txt|html)$/.test(url)) return next(url, context);
    return {
      format: "module",
      source: "export default " + JSON.stringify(readFileSync(new URL(url), "utf8")),
      shortCircuit: true
    };
  }
});
const { default: worker, Outbox } = await import("./worker.mjs");
const origin = "https://mail.mercygames.studio",
  gmail = "alexander.gamedev34@gmail.com",
  sender = "alex@mercygames.studio";
const owner = { access: { getIdentity: async () => ({ email: gmail }) } };
const values = { to: "reader@example.org", subject: "Тема", body: "Текст" };
function setup(submit = async () => ({ messageId: "sent1@cloudflare.test" })) {
  const db = new DatabaseSync(":memory:");
  const sql = {
    exec(statement, ...args) {
      const rows = db
        .prepare(statement)
        .all(...args.map((a) => (a instanceof ArrayBuffer ? new Uint8Array(a) : a)));
      return { toArray: () => rows };
    }
  };
  const storage = {
    sql,
    transactionSync(fn) {
      db.exec("BEGIN");
      try {
        const result = fn();
        db.exec("COMMIT");
        return result;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    }
  };
  const env = { EMAIL: { send: submit } };
  const outbox = new Outbox({ storage }, env);
  env.OUTBOX = {
    idFromName: (n) => n,
    get: () => ({ fetch: (url, init) => outbox.fetch(new Request(url, init)) })
  };
  const post = (path, data, ctx = owner, requestOrigin = origin) =>
    worker.fetch(
      new Request(origin + path, {
        method: "POST",
        headers: { Origin: requestOrigin, "Content-Type": "application/json" },
        body: JSON.stringify(data)
      }),
      env,
      ctx
    );
  const call = (path, data) => post(path, data).then((r) => r.json());
  const list = (folder) => call("/api/list", { folder });
  return { env, post, call, list };
}
test("mailbox is owner-only and internal receive is never an HTTP route", async () => {
  const { env, post } = setup();
  for (const ctx of [{}, { access: { getIdentity: async () => ({ email: "other@example.org" }) } }]) {
    assert.equal((await worker.fetch(new Request(origin), env, ctx)).status, 403);
    assert.equal((await post("/api/list", { folder: "inbox" }, ctx)).status, 403);
  }
  assert.equal((await worker.fetch(new Request("https://example.org"), env, owner)).status, 404);
  assert.equal((await worker.fetch(new Request(origin), env, owner)).status, 200);
  assert.equal((await post("/receive", {})).status, 404);
  assert.equal((await post("/api/list", { folder: "inbox" }, owner, "https://other.example")).status, 403);
  assert.equal((await post("/api/save", { body: "a".repeat(192001) })).status, 400);
});
test("autosave, conditional edits, trash, restore and stable pagination", async () => {
  const { post, call, list } = setup();
  const id = crypto.randomUUID(),
    data = { id, version: 0, ...values };
  assert.equal((await call("/api/save", data)).version, 1);
  assert.equal((await call("/api/save", data)).version, 1);
  assert.equal((await call("/api/save", { ...data, version: 1, body: "v2" })).version, 2);
  assert.equal((await post("/api/save", { ...data, version: 1, body: "stale" })).status, 409);
  assert.equal((await post("/api/move", { id, version: 2, trash: true })).status, 200);
  assert.deepEqual((await list("trash")).counts, { inbox: 0, sent: 0, drafts: 0, trash: 1 });
  assert.equal((await call("/api/open", { id })).body, "v2");
  assert.equal((await post("/api/move", { id, version: 3, trash: false })).status, 200);
  for (let i = 0; i < 50; i++) await call("/api/save", { ...data, id: crypto.randomUUID() });
  const first = await list("drafts");
  const second = await call("/api/list", { folder: "drafts", cursor: first.next });
  assert.equal(first.rows.length, 50);
  assert.equal(second.rows.length, 1);
  assert.equal(new Set([...first.rows, ...second.rows].map((m) => m.id)).size, 51);
});
const source =
  "From: Studio <author@example.org>\r\nTo: " +
  sender +
  "\r\nReply-To: team@example.org\r\nMessage-ID: <incoming@example.org>\r\nReferences: <prior@example.org>\r\nSubject: Question\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Hello <b>Alex</b></p>";
function inbound(raw, forward) {
  return {
    to: sender,
    from: "author@example.org",
    headers: new Headers(),
    raw: new Response(raw).body,
    forward
  };
}
test("archives MIME and original, forwards to Gmail, deduplicates SMTP retry, replies in-thread", async () => {
  const payloads = [],
    forwards = [];
  const { env, call, list } = setup(async (data) => {
    payloads.push(data);
    return { messageId: "<response@example.org>" };
  });
  for (const raw of [source, "Received: from relay\r\n" + source])
    await worker.email(
      inbound(raw, async (to) => forwards.push(to)),
      env
    );
  assert.deepEqual(forwards, [gmail, gmail]);
  const inbox = await list("inbox");
  assert.equal(inbox.rows.length, 1);
  assert.equal(inbox.rows[0].unread, 1);
  const m = await call("/api/open", { id: inbox.rows[0].id });
  assert.match(m.body, /Hello Alex/);
  assert.equal(m.replyTo, "team@example.org");
  assert.equal((await list("inbox")).rows[0].unread, 0);
  const original = await worker.fetch(new Request(origin + "/original?id=" + m.id), env, owner);
  assert.equal(await original.text(), source);
  const id = crypto.randomUUID();
  await call("/api/save", { ...values, id, version: 0, parent: m.id, to: m.replyTo });
  const submission = { id, version: 1, requestId: crypto.randomUUID() };
  assert.equal((await call("/send", submission)).state, "accepted");
  assert.equal((await call("/send", submission)).state, "accepted");
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].from, sender);
  assert.equal(payloads[0].to, m.replyTo);
  assert.deepEqual(payloads[0].headers, {
    "In-Reply-To": "<incoming@example.org>",
    References: "<prior@example.org> <incoming@example.org>"
  });
  assert.deepEqual((await list("sent")).counts, { inbox: 1, sent: 1, drafts: 0, trash: 0 });
});
test("legacy send, concurrent retries and provider rejection preserve truthful state", async () => {
  let release, notify;
  const started = new Promise((resolve) => {
    notify = resolve;
  });
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let attempts = 0;
  const { env, call, list } = setup(async () => {
    attempts++;
    notify();
    await gate;
    return { messageId: "id@example.org" };
  });
  const data = { ...values, requestId: crypto.randomUUID() };
  assert.equal((await call("/status", data)).state, "missing");
  const first = call("/send", data);
  await started;
  assert.equal((await call("/send", data)).state, "unknown");
  release();
  assert.equal((await first).state, "accepted");
  assert.equal(attempts, 1);
  env.EMAIL.send = async () => {
    throw Object.assign(new Error(), { code: "E_SENDER_NOT_VERIFIED" });
  };
  const invalid = { ...data, requestId: crypto.randomUUID() };
  assert.equal((await call("/send", invalid)).state, "rejected");
  env.EMAIL.send = async () => {
    throw new Error("Uncertain");
  };
  const bad = { id: invalid.requestId, version: 1, requestId: crypto.randomUUID() };
  assert.equal((await call("/send", bad)).state, "unknown");
  assert.equal((await call("/status", bad)).state, "unknown");
  assert.equal((await list("drafts")).counts.drafts, 1);
  assert.equal((await list("sent")).counts.sent, 1);
});
test("large multipart mail retains readable text and the full downloadable attachment", async () => {
  const { env, call, list } = setup();
  const raw = [
    "From: Studio <author@example.org>",
    "Subject: Large attachment",
    'Content-Type: multipart/mixed; boundary="test-parts"',
    "",
    "--test-parts",
    "Content-Type: text/plain",
    "",
    "Read this on the site.",
    "--test-parts",
    "Content-Type: application/octet-stream",
    'Content-Disposition: attachment; filename="asset.bin"',
    "",
    "a".repeat(7 * 1024 * 1024),
    "--test-parts--",
    ""
  ].join("\r\n");
  await worker.email(
    inbound(raw, async () => {}),
    env
  );
  const { id } = (await list("inbox")).rows[0];
  assert.match((await call("/api/open", { id })).body, /Read this on the site/);
  const original = await worker.fetch(new Request(origin + "/original?id=" + id), env, owner);
  assert.equal(await original.text(), raw);
});
test("archive errors still attempt Gmail forwarding and surface the failure", async () => {
  const { env } = setup();
  let forwarded;
  env.OUTBOX.get = () => ({ fetch: async () => new Response(null, { status: 503 }) });
  await assert.rejects(
    worker.email(
      inbound(source, async (to) => {
        forwarded = to;
      }),
      env
    )
  );
  assert.equal(forwarded, gmail);
});
