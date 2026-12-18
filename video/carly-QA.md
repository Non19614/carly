# Carly · final QA · 17 December 2026

The final MP4 is byte-identical to the approved V5 review. SHA-256 dce8ce7bec7535d346b7652a5db1cab60104911d46bad728059928b67f5c42d2

## Playback and accessibility

- Full FFmpeg decode completed without errors. Both streams run 120.000 seconds. H.264 1920 × 1080, 16:9, 30 fps, 3,600 frames, yuv420p. AAC stereo at 48 kHz.
- Integrated loudness −15.4 LUFS, loudness range 3.7 LU, true peak −1.7 dBTP. Original instrumental and cues under Bella’s English narration.
- 43 burned-in captions plus standalone SRT. Cue order, boundaries, text and caption-region contrast checked across 3,136 expected caption frames. CKB spelling normalized. Sync based on phrase timing. Visual inspection used sampled frames, including recorded UI and closing links. No need to enable external captions on the MP4.
- First product view at 15.5 s. Product screens, recorded workflows, order and expiry evidence, architecture, test results and fee calculation occupy about 82.5 seconds (69%). Footage is cropped from 1280 × 900 sessions. Key amounts are repeated in larger type.

## Accuracy and limits

- Cross-checked saved V3 evidence. Independent browser buyer, separate rider session, virtual passkey, no hosted buyer payment. 90 goods + 10 dispatch − 0.45 goods fee − 0.002 network allowance = 99.548 test CKB. Committed output to project demo recipient. Seller funds are hosted until withdrawal from testnet float.
- Wrong-code rejection was local. Second order goods cancelled after dispatch, deposit settled. Buyer balance recovery was not measured. Misleading 100-returned headline excluded from the film. Expiry is labelled earlier evidence. Metrics are historical and include one independent local node scenario. Separate TUSD example gives 49.775 after 0.225 fee.
- Release fields, QR and withdrawal input are blurred in recorded footage. Public transaction references remain visible. No visible credentials found in sampled frames. Illustrations staged. WhatsApp option shown without sending. Rider used code entry. Lagos pilot, mainnet and cash-out remain future work.
- GitHub was inaccessible anonymously at audit. Judge access unverified. No submission or upload performed.

## Editing

The source ZIP is for private editing. It includes longer recordings with unused UI states, including the inconsistent refund screen. Share only the approved MP4 as the film. No environment files or wallet keys are included.

On macOS with Python 3, Pillow, FFmpeg, FFprobe, Node and the system fonts, run these from the extracted project root in order. No API calls are needed.

    python3 video/assemble.py
    python3 video/rough.py
    node video/score.mjs
    python3 video/polish.py

The rebuilt review is video/carly-V5-review.mp4. The narration master runs 106.71 seconds. The separate timed WAV includes the edit pauses. Run video/qa.py on the delivery folder containing the final MP4. Rebuilding can change binary checksums across encoder versions.
