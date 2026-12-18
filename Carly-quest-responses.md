# Carly | Fiber Network Product Hackathon

## 1. Team update

There are three of us working on Carly.

- **Emmanuel Olagbemisoye (Odun), Software Developer** — Builds the checkout, connects it to Fiber and tests what happens to the money when a delivery succeeds or fails.
- **Ajose Joshua, Project Manager** — Coordinates the work, schedules testing and follows up on issues raised during walkthroughs.
- **Echo, Product Manager** — Turns feedback from buyers, sellers and riders into product decisions, especially around checkout instructions and when to hand over a parcel.

A good example of how our roles fit together is the delivery code. We need to understand where a rider might get confused, build a clear instruction into the app, then test whether someone can follow it without us standing beside them.

## 2. Team name

Carly

## 3. Project overview

Carly is a payment link for people who buy and sell physical goods through Instagram and WhatsApp. A seller can agree on a price in a chat and send a link without moving the customer to a new marketplace.

Imagine ordering a phone from a store in Ikeja. You lock the payment and keep a private delivery code. The seller can see the money is committed and claim the agreed dispatch deposit when they send the parcel. At your door, you check the phone before sharing the code. The rider waits for payment confirmation before handing it over.

The full flow works today on CKB Testnet using assets with no monetary value.

[Try Carly](https://carly-five.vercel.app) · [Watch the two-minute demo](https://youtu.be/5_vSMubCDo8)

## 4. Problem or pain point

A buyer asks, “How do I know you'll send the phone I paid for?” The seller asks, “What if I pay a rider and you stop answering?” Both have a good reason to hesitate.

With an upfront transfer, the buyer takes the risk of receiving the wrong item or nothing at all. With payment on delivery, the seller may pay for a wasted trip. Some sellers ask for a delivery fee upfront, while buyers check reviews or insist on meeting in person.

For a seller paying ₦4,000 per trip, five failed deliveries would cost ₦20,000 before return trips or staff time. That's an example of the cost. We still need to measure how often it happens across Lagos stores.

## 5. Value proposition

Buyers can inspect what arrives before releasing the goods payment. Sellers can see that the buyer has committed the money and protect their agreed dispatch costs if a delivery falls through.

## 6. Target audience

We're starting with independent gadget shops in Ikeja, Lagos, that sell through Instagram or WhatsApp, use dispatch riders and already have customers who pay in crypto. A phone is a good first use case because the buyer can check the model, storage and visible condition at the door.

The service also has to work for the rider, who needs one clear answer about when it's safe to release the parcel. Our first pilot will exclude cash-only orders, digital goods and deliveries where inspection isn't allowed. Naira-only customers will need a local payment option before Carly is practical for them.

## 7. Market research and size

We walked two Ikeja gadget vendors through Carly and reviewed published research on Nigerian social commerce. Those conversations helped us choose a starting segment. They were too small a sample to estimate how many shops would adopt Carly.

- **TAM — national market.** PayNXT360 forecasts about **$3.81 billion** in Nigerian social commerce sales in 2026. We use that as a broad ceiling across all categories and payment methods.
- **SAM — merchants we could serve first.** We estimate 5,000–15,000 relevant Lagos social sellers and assume 10–20% could use a crypto payment option. That gives **500–3,000 merchants**. At 40 orders per month, $35 in goods per order and 80% completion, each merchant would settle $1,120 monthly. That works out to **$6.7 million–$40.3 million** in annual goods sales.
- **SOM — first commercial year.** Our goal is **20–100 regularly active merchants**. At that level, annualized goods sales would be **$269,000–$1.34 million**. Actual first-year volume will depend on how quickly we onboard them.

These figures describe sales through the product. Carly earns only a fraction of that. The Lagos merchant count, crypto acceptance and order assumptions are estimates we'll test by asking shops about their last month of deliveries and tracking repeat orders.

[PayNXT360 market forecast](https://www.paynxt360.com/report-store/view/nigeria-social-commerce-market-analysis-2026) · [Vendor walkthrough notes, sessions 7–8](https://github.com/Non19614/carly/blob/53205c2/docs/OUTSIDE_TESTERS.md)

## 8. Competition and differentiation

Our biggest competitor is the way people already close a sale in a chat. Bank transfers are familiar, payment on delivery lets buyers inspect first, and some sellers collect a dispatch fee separately. Buyers can also choose a marketplace with buyer protection or use an escrow service.

Carly lets both sides stay in the chat where they agreed on the sale. It handles dispatch and goods separately and gives the rider a clear handover decision. Even a correct code isn't enough if the payment has expired.

The timing makes sense for a small pilot because we met vendors who already understand crypto payments, and Fiber now lets us demonstrate the payment hold in a browser. A competitor could copy the link. The harder work is making it reliable when a rider loses connectivity, a buyer rejects an item or a withdrawal needs to be retried. Trust with local shops and riders is something we still have to earn.

## 9. Product-market fit

The strongest signal so far came from Gizmo Stores. The founder could already picture which customers would use Carly because some pay her in crypto. She also pointed out that riders would need a quick explanation. That tells us both where to start and what could stop a second order.

We'll track how many merchants send a second link without a reminder, use Carly again the following month and put a growing share of eligible orders through it. We'll also measure how many deliveries finish without our help and whether sellers still choose Carly when they pay the full 0.5% fee.

Our six-month target is at least 15 repeat monthly merchants and a delivery completion rate of at least 70%. We haven't established product-market fit yet.

## 10. Validation and traction

Eight people tried Carly on testnet during the hackathon, including two gadget vendors in Ikeja, five Discord testers and one friend who tried it without guidance.

- **BurnaGadget** created a link and tried the buyer and seller flows. The owner asked what happens in a dispute. We clarified the inspection rules, delivery window and what the transaction record can prove.
- **Gizmo Stores** expressed interest in using Carly with existing crypto-paying clients and flagged the need for rider training.
- **A Discord tester** scanned a QR code and got a string of characters instead of the handover screen. We fixed the link and verified the new flow with an iPhone camera.

These were product walkthroughs. No real money changed hands, and we have no paid orders or signed merchant commitments to report.

[Testing notes and fixes](https://github.com/Non19614/carly/blob/53205c2/docs/OUTSIDE_TESTERS.md)

## 11. User experience, onboarding and go-to-market

We'll start by visiting 10–20 gadget sellers in Ikeja and walking each shop through a successful delivery and a rejected one. We'll ask each seller to include a regular dispatch rider so we can see where the instructions break down.

The seller enters the item, total and dispatch cost, then shares the link in the existing chat. The buyer sees the payment split and refund terms before locking funds. Carly shows whose turn it is and warns the buyer to keep the code private until inspection. The rider enters or scans it and waits for confirmation.

The independent browser wallet can take a few minutes to set up the first time. We'll explain that upfront and measure where buyers leave. For growth, we'll test introductions from shop owners and riders, then compare which referrals lead to repeat orders.

## 12. Revenue model and sustainability

Carly charges sellers **0.5% of successfully settled goods payments**. There's no Carly fee on dispatch deposits, cancellations or expired payments. On a 50 test TUSD order with 45 for goods and 5 for dispatch, Carly takes 0.225 and the seller keeps 49.775 before any separate withdrawal costs.

At our assumed $1,120 in monthly settled goods per merchant, that earns $5.60 per merchant, or $560 per month at 100 active merchants. That's modest. It won't cover a full team, compliance and support.

We need to measure onboarding time, support costs, channel funding and withdrawal expenses before claiming a margin. We'll focus on repeat use and referrals, with no token rewards in the model. The fee works on testnet. Commercial revenue is still zero.

## 13. Fiber use and system design

Fiber makes it possible for the buyer to commit money before a rider sets out while keeping the goods payment out of the seller's reach until inspection.

1. The seller creates a link. The buyer's browser generates a private code and sends a digital fingerprint of it to Carly.
2. Fiber creates two conditional payments, called hold invoices. One covers dispatch and the other covers the goods. Each can be released separately.
3. When the seller marks the parcel dispatched, they can collect the deposit. The goods stay locked.
4. After inspection, the buyer shares the code. Carly checks it against the fingerprint and checks the live payment status on Fiber. The rider gets the handover message only after Fiber confirms settlement.
5. If the buyer rejects the parcel, the goods hold can be cancelled. If the hold expires, the seller can't use the code to collect it. The dispatched deposit stays with the seller.

In the recorded test, 100 test CKB split into 90 for goods and 10 for dispatch. After a 0.45 platform fee and 0.002 network allowance, 99.548 test CKB reached the demo payout address. The on-chain transaction proves the payout. The video shows the preceding Fiber steps.

[Demo](https://youtu.be/5_vSMubCDo8) · [Run the live self-test](https://carly-five.vercel.app/#/selftest) · [Verify records](https://carly-five.vercel.app/#/verify) · [CKB Testnet payout](https://pudge.explorer.nervos.org/transaction/0x4e933c6594d0954fe43285f5d0e551739faa7f2fdf1fdad53977ff6e40a349c7)

## 14. Technical implementation and roadmap

We built the web app with JavaScript and Vite, backed by Node.js. Our hub runs Fiber Node v0.10.1. The independent buyer wallet runs in the browser using @nervosnetwork/fiber-js and WebAssembly. We use @ckb-ccc/core for CKB transactions and record a fingerprint of our event history on CKB so changes can be detected.

The browser demo uses test CKB. We also tested test TUSD, a CKB token using xUDT, with a separate Fiber node. The hosted demo wallet is an optional shortcut. Our independent tests covered 300 public hub holds and six end-to-end scenarios. The latest local test run passed all 18 checks.

Seller payouts can be forwarded to a configured testnet address or held on the hub for withdrawal. A separate prefunded testnet wallet supplies those payouts. Direct settlement to an independent seller Fiber wallet, naira cash-out and commercial mainnet payments remain unfinished.

Next we'll improve wallet setup and rider instructions, correct the refund summary after dispatch, test with merchants and complete security and legal reviews before a real-money launch.

[System design](https://github.com/Non19614/carly/blob/53205c2/docs/ARCHITECTURE.md) · [Independent test results](https://github.com/Non19614/carly/blob/53205c2/fixtures/phase2_independent_e2e.json)

## 15. Security, regulation and key risks

The biggest risk at the door is a buyer sharing the code too early or a rider accepting a screenshot as proof. Carly warns the buyer before payment and requires live settlement confirmation. If the hub is offline or the payment has expired, the rider must keep the parcel.

The code proves the buyer authorized release. It can't prove that a phone is genuine or settle a later warranty dispute. We need clear inspection and return terms, a support process and a way to handle complaints fairly.

We also carry risk while seller balances sit on the hub. Before launch, we need an independent security review, safeguards for payout keys, checks that available funds cover what we owe merchants, and a recovery plan for outages.

Nigeria is our first market. We'll seek Nigerian legal advice on whether our activities require licensing or a regulated partner, how customer identification and anti-money-laundering rules apply, and how to meet consumer protection and privacy obligations. Naira conversion will remain out of scope until we have a compliant route.

[Nigeria SEC digital asset rules](https://sec.gov.ng/documents/8/Rules-on-Issuance-Offering-and-Custody-of-Digital-Assets.pdf) · [Nigeria Data Protection Act](https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf)
