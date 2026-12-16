# Carly — Product Design Brief (`DESIGN.md`)

> Pre-design brief. Answers only the locked product-design decisions before any visual or UI implementation begins.

---

## 1. Visitor & Audience Priority

1. **Primary (design this page first):** A buyer who just received a **"Pay Safely"** link in an Instagram or WhatsApp DM and is deciding whether to trust a stranger with their money.
2. **Secondary:** Sellers who create and share the "Pay Safely" links.
3. **Tertiary:** Judges — all protocol detail lives behind **one `"How it works"` link**, never on the main screen.

---

## 2. Five-Second Idea

> **Your money stays locked until you say your parcel arrived.**
> Anything the visitor must read beyond that to understand the page is too much.

- **Headline:** `"Your money waits until your parcel arrives."`
- **Subline:** `"Pay a seller you've never met. You hold the release code."`
- **One visual, one button:** The dispatch slip below, and **`Try a test order`**.
- **Banned words on buyer screens:** `"channel"`, `"hold invoice"`, `"CKB"`, `"Fiber"`.

---

## 3. Core Metaphor — Dispatch Slip with a Tear-Off Stub

Lagos dispatch riders already carry paper waybills, so the physical object needs zero explanation. The tear-off stub **is** the delivery code: the buyer keeps it and tears it off only after inspecting the parcel.

| Product State | Dispatch Slip Representation |
| --- | --- |
| **Locked** | Slip is stapled to the parcel, with the stub still attached. |
| **Released** | Stub is torn off and handed to the rider. Rubber-stamped **`RELEASED`**. |
| **Refunded or expired** | Rubber-stamped **`VOID`**, showing the amount returned. |
| **Dispatch deposit** | Small boxed line on the slip: **`"Seller's dispatch fee, refundable until dispatch"`**. |

---

## 4. Look and Feel

- **Surface & ink:** Off-white paper texture with black ink.
- **Typography:** Monospace font for the release code; rubber-stamp treatment for status marks.
- **Colour:** **One** signal colour for the stamps.
- **Structure:** A **perforated line** separating the main slip from the tear-off stub below it.
- **Avoid:** Gradients and anything that looks like crypto.

---

## 5. Honesty Touches

- A small **`TEST MODE`** rubber stamp in a corner of the slip.
- A quiet line at the bottom of the slip: **`"Paid from a demo wallet. Switch to your own wallet in settings."`**
- Keeps the real-vs-demo disclosure visible on every screen without breaking the paper-waybill metaphor.
