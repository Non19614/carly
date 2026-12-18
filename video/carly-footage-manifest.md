# V3 review reel

V3-previews.mp4 runs 47.80 seconds silent at 1920×1080, 30 fps. Captured on carly-five.vercel.app in isolated Chrome sessions with virtual WebAuthn and a real independent browser Fiber wallet. No replay or hosted buyer payment. Sources are 1280×900 WebM in run-1797505759364. Masking applied to secret fields during capture. Setup and idle time cut. See clips.py for source timecodes and previews.txt for playback order.

01 seller creates link, 02 buyer locks, 03 seller dispatches, 04 rider enters code, 05 seller withdraws, 06 rider sees invalid code, 07 evidence.json and earlier fixture scenario D.

The first order settled with a 0.45 test CKB goods fee and 0.002 withdrawal allowance. check.mjs queried the order API and testnet.ckb.dev. The committed output was 99.548 to the project demo recipient. Seller balances remain on the hub until withdrawal from a prefunded float.

The second order had a locally rejected incorrect code and seller cancellation after dispatch. The app refund headline shows 100 returned despite the settled 10 deposit and 90 cancelled goods. Exclude this headline. No independent buyer balance delta measured. Expiry evidence comes from an earlier test. No customer, WhatsApp transmission or physical QR scan. Capture script creates real test orders if rerun.
