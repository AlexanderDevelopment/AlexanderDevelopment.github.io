import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

registerHooks({
  load(url, context, next) {
    if (!/\.(html|css|txt)$/.test(url)) return next(url, context);
    return { format: "module", source: "export default " + JSON.stringify(readFileSync(new URL(url), "utf8")), shortCircuit: true };
  }
});
const { default: worker, Outbox } = await import("./worker.mjs");
const origin = "https://mail.mercygames.studio";
const owner = { access: { getIdentity: async () => ({ email: "alexander.gamedev34@gmail.com" }) } };
const draft = { to: "reader@example.org", subject: "Subject", body: "Text", requestId: crypto.randomUUID() };
function send(path, data, requestOrigin = origin) {
  return new Request(origin + path, {
    method: "POST", headers: { Origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify(data)
  });
}
function environment() {
  const db = new DatabaseSync(":memory:");
  const sql = { exec(statement, ...args) {
    const rows = db.prepare(statement).all(...args);
    return { toArray: () => rows };
  } };
  const env = { SMTP2GO_API_KEY: "test-placeholder" };
  const outbox = new Outbox({ storage: { sql } }, env);
  env.OUTBOX = { idFromName: name => name, get: () => ({
    fetch: (url, init) => outbox.fetch(new Request(url, init))
  }) };
  return env;
}

test("page and send require the exact Access owner, host and same-origin JSON", async () => {
  const env = environment();
  for (const ctx of [{}, { access: { getIdentity: async () => ({ email: "other@example.org" }) } }]) {
    assert.equal((await worker.fetch(new Request(origin), env, ctx)).status, 403);
    assert.equal((await worker.fetch(send("/send", draft), env, ctx)).status, 403);
  }
  assert.equal((await worker.fetch(new Request("https://example.org"), env, owner)).status, 404);
  assert.equal((await worker.fetch(new Request(origin), env, owner)).status, 200);
  assert.equal((await worker.fetch(send("/send", draft, "https://example.org"), env, owner)).status, 403);
  assert.equal((await worker.fetch(send("/send", { ...draft, to: "two@example.org,three@example.org" }), env, owner)).status, 400);
  assert.equal((await worker.fetch(send("/send", draft), {}, owner)).status, 503);
});

test("status checks never send; simultaneous submissions share the first provider outcome", async t => {
  const env = environment();
  let release;
  const sending = new Promise(resolve => { release = resolve; });
  let notify;
  const started = new Promise(resolve => { notify = resolve; });
  const provider = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.smtp2go.com/v3/email/send");
    const payload = JSON.parse(init.body);
    assert.equal(payload.sender, "alex@mercygames.studio");
    assert.deepEqual(payload.to, [draft.to]);
    notify();
    await sending;
    return Response.json({ data: { succeeded: 1, failed: 0 } });
  });
  const call = (path, data = draft) => worker.fetch(send(path, data), env, owner).then(r => r.json());
  assert.equal((await call("/status")).state, "missing");
  assert.equal(provider.mock.callCount(), 0);
  const first = call("/send", { ...draft, sender: "untrusted@example.org" });
  await started;
  assert.equal((await call("/send")).state, "unknown");
  release();
  assert.equal((await first).state, "accepted");
  assert.equal((await call("/status")).state, "accepted");
  assert.equal((await call("/send")).state, "accepted");
  assert.equal(provider.mock.callCount(), 1);
});

test("provider 200 with a rejection and ambiguous provider errors do not report success", async t => {
  const env = environment();
  const provider = t.mock.method(globalThis, "fetch", async () => Response.json({ data: { succeeded: 0, failed: 1 } }));
  const submit = data => worker.fetch(send("/send", data), env, owner).then(r => r.json());
  assert.equal((await submit(draft)).state, "rejected");
  provider.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  const next = { ...draft, requestId: crypto.randomUUID() };
  assert.equal((await submit(next)).state, "unknown");
  assert.equal((await submit(next)).state, "unknown");
  assert.equal(provider.mock.callCount(), 2);
});
