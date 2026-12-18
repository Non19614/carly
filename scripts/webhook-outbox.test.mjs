import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";
import { WebhookOutbox } from "../packages/escrow-core/webhook-outbox.mjs";

test("persisted lifecycle events deliver after restart, retry preserves sequence, secrets stay excluded", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-webhook-test-"));
  try {
    let service = new EscrowService({ sellerFiber: {}, dataDir: dir });
    const { order } = service.createOrder({ sellerHandle: "@merchant", itemName: "Webhook test", amountCkb: 10, dispatchCost: 0 });
    service._appendEvent("GOODS_HOLD_LOCKED", order.id, { paymentHash: "0xpublic" });
    service._appendEvent("DEPOSIT_SETTLED", order.id, {});
    service._appendEvent("GOODS_HOLD_SETTLED", order.id, {});
    service._appendEvent("GOODS_HOLD_CANCELLED", order.id, {});
    service = new EscrowService({ sellerFiber: {}, dataDir: dir });
    const calls = [];
    let fail = true;
    const dispatcher = { async dispatch(event) { calls.push(event); return { ok: !fail }; } };
    const first = new WebhookOutbox({ service, url: "https://merchant.example/webhook", secret: "test-secret", dispatcher });
    await first.flush();
    assert.equal(calls.length, 1);
    const retriedSeq = calls[0].seq;
    fail = false;
    const recovered = new WebhookOutbox({ service, url: first.url, secret: first.secret, dispatcher });
    await recovered.flush();
    assert.equal(calls[1].seq, retriedSeq);
    assert.deepEqual(calls.slice(1).map((call) => call.eventType), ["ORDER_LOCKED", "DISPATCHED", "SETTLED", "REFUNDED"]);
    assert.ok(!JSON.stringify(calls.map((call) => call.data)).match(/token|preimage|deliveryCode/i));
    const third = new WebhookOutbox({ service, url: first.url, secret: first.secret, dispatcher });
    await third.flush();
    assert.equal(calls.length, 5);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
