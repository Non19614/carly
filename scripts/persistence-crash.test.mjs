import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";

test("corrupt authoritative snapshot fails closed instead of loading stale projections", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-corrupt-state-"));
  try {
    fs.writeFileSync(path.join(dir, "orders.json"), "{}");
    for (const value of ["{", "null", '{"version":1,"orders":{},"events":{}}']) {
      fs.writeFileSync(path.join(dir, "state.json"), value);
      assert.throws(() => new EscrowService({ sellerFiber: {}, dataDir: dir }));
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SIGKILL between order and event projection writes cannot lose a settlement event", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-persist-boundary-"));
  const worker = `
    import { EscrowService } from "./packages/escrow-core/escrow-service.mjs";
    import { generateDeliverySecret } from "./packages/escrow-core/crypto.mjs";
    let status = "Received";
    const fiber = {
      async newHoldInvoice() { return { invoice_address: "fibt1mock" }; },
      async getInvoice() { return { status }; },
      async settleInvoice() { status = "Paid"; },
    };
    const service = new EscrowService({ sellerFiber: fiber, dataDir: process.env.CARLY_CRASH_DIR });
    const { order } = service.createOrder({ sellerHandle: "@crash", itemName: "Persistence boundary", amountCkb: 10, dispatchCost: 0 });
    const secret = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await service.issueHoldInvoice(order.id, secret.paymentHashHex);
    await service.syncOrder(order.id);
    const write = service._writeJsonAtomic.bind(service);
    service._writeJsonAtomic = (file, value) => {
      write(file, value);
      if (file === service.ordersFile && service.getOrder(order.id).status === "SETTLED") process.kill(process.pid, "SIGKILL");
    };
    await service.settleWithDeliveryCode(order.id, secret.deliveryCode);
  `;
  try {
    const child = spawn(process.execPath, ["--input-type=module", "-e", worker], { env: { ...process.env, CARLY_CRASH_DIR: dir }, stdio: ["ignore", "pipe", "pipe"] });
    let diagnostic = "";
    child.stderr.on("data", (value) => { diagnostic += value.toString(); });
    const exit = await new Promise((resolve) => child.once("exit", (code, signal) => resolve({ code, signal })));
    assert.equal(exit.signal, "SIGKILL", diagnostic);
    const recovered = new EscrowService({ sellerFiber: {}, dataDir: dir });
    const order = Object.values(recovered.orders)[0];
    assert.equal(order.status, "SETTLED");
    assert.equal(order.platformFeeShannons, "5000000");
    assert.equal(recovered.getEventsForOrder(order.id).filter((event) => event.type === "GOODS_HOLD_SETTLED").length, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
