import fs from "node:fs";
import path from "node:path";
import { WEBHOOK_EVENT_MAP, WebhookDispatcher } from "./webhooks.mjs";

// Events are the durable outbox. Advance the cursor only after acknowledgement.
export class WebhookOutbox {
  constructor({ service, url, secret, dispatcher = new WebhookDispatcher() }) {
    this.service = service;
    this.url = url;
    this.secret = secret;
    this.dispatcher = dispatcher;
    this.cursorFile = path.join(service.dataDir, "webhook-cursor.json");
    this.cursor = fs.existsSync(this.cursorFile) ? JSON.parse(fs.readFileSync(this.cursorFile, "utf8")).seq : 0;
    this.running = false;
    this.retryAt = 0;
  }

  async flush() {
    if (this.running || !this.url || !this.secret || Date.now() < this.retryAt) return;
    this.running = true;
    try {
      for (const entry of this.service.events.filter((event) => event.seq > this.cursor)) {
        const eventType = WEBHOOK_EVENT_MAP[entry.type];
        const order = eventType ? this.service.getOrder(entry.orderId) : null;
        if (eventType && order?.kind !== "benchmark") {
          const result = await this.dispatcher.dispatch({ url: this.url, secret: this.secret, eventType, orderId: entry.orderId, seq: entry.seq, data: { eventHash: entry.entryHash, asset: order.asset, paymentHash: order.paymentHash, depositStatus: order.depositStatus } });
          if (!result.ok) { this.retryAt = Date.now() + 60000; break; }
        }
        this.service._writeJsonAtomic(this.cursorFile, { seq: entry.seq });
        this.cursor = entry.seq;
      }
    } finally { this.running = false; }
  }
}
