# Outside Tester Feedback (`docs/OUTSIDE_TESTERS.md`)

Only real, unedited external test reports are logged here. No synthetic or fabricated entries.

---

## Sessions 1–5 — Unverified Discord Testers (2026-12-17)

- **Channel:** Discord (builder shared the live test link in a public channel).
- **Sample size:** `n = 5` people tried the live link.
- **Role / location:** Unknown (not verified as Lagos social-commerce buyers or sellers).
- **Consent for naming:** None requested; kept anonymous.
- **Verbatim / observed feedback:**
  - One tester reported that when she scanned the buyer's delivery QR code with her native phone camera, it showed a raw hex string and offered to redirect to Google Search instead of opening Carly.
- **Root cause & fix shipped:**
  - `web/main.js` had encoded `secret.preimageHex` (`0x...`) as plain text in the QR code.
  - Fixed in commits `df49638` and `5da2e06` so the QR encodes `${location.origin}/#/seller/${orderId}?code=${deliveryCode}` (inside the `#` URL hash fragment, so it is never sent to the server, preserving Invariant 7).
  - Verified on physical iPhone Safari camera: scanning now opens the Seller Handover screen with the release code pre-filled and strips `?code=` from the address bar immediately.

---

## Session 6 — Unguided Friend Walkthrough (2026-12-17)

- **Channel:** In-person / direct link (`https://carly-five.vercel.app`), handed over with no explanation.
- **Sample size:** `n = 1` friend (not a verified Lagos commercial vendor).
- **Consent for naming:** Kept anonymous.
- **Observed result:** Completed the flow without complaints after the turn-tracker, plain `"delivery code"`, and pre-lock warning updates.

---

## Open Work

- Structured field interviews and doorstep handover tests with verified Lagos social-commerce buyers and sellers (logged separately in [`docs/DISCOVERY.md`](DISCOVERY.md) once conducted with date and consent).
