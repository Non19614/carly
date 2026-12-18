# Commercial model and pilot

Carly serves Lagos Instagram and WhatsApp sellers who already understand stablecoin payments and use dispatch riders. This is a proposed customer segment, marked ASSUMPTION. I have not established market size, paid demand or retention from protocol tests.

## Revenue

The implemented testnet fee is 0.5% of successfully settled goods. The fee excludes the dispatch deposit. Cancelled and expired goods payments earn no fee. A minimum fee is NOT BUILT, and its price is an ASSUMPTION.

A paid seller tier is NOT BUILT. Its possible value includes reusable links, reporting and support. Carly's cryptographic seller ID does not verify Instagram ownership. I will test willingness to pay before setting a subscription price.

Carly takes no share of dispatch deposits. It must never earn more when deliveries fail.

## Editable economics

Run `node scripts/unit-economics.mjs --write-doc` for the baseline and sensitivity grid. [Inputs and output](UNIT_ECONOMICS.md) and [machine-readable assumptions](../fixtures/unit_economics.json) show the calculation. The model applies the actual bounded deposit policy and charges fees on goods after the deposit. It accounts for a residual wasted-trip loss when the capped deposit cannot cover the declared dispatch cost.

Hub channel counts conservatively allow both deposit and goods holds before dispatch. Infrastructure, holding time, off-ramp spread and cost of capital remain ASSUMPTION inputs. Railway credits in a health snapshot describe test deployment spend, not a validated monthly production cost.

## Pilot criteria

The proposed pilot is 30 days with 10 Lagos vendors. Both figures are ASSUMPTION targets, not completed work.

| Question | Measurement | Stop or change criterion |
| --- | --- | --- |
| Will sellers pay? | Ask each seller after 5 completed test orders whether they would pay the proposed fee. | Fewer than 4 of 10 accept the fee. Revisit pricing before expansion. |
| Do dispatches finish? | Protocol-confirmed settlement and post-dispatch refunds. | More than 15% post-dispatch refunds. Investigate delivery failures. |
| Do buyers lock payment? | Consented link-open to lock conversion, with the possible deposit loss visible. | More than 30% abandon before lock. Test a lower cap and clearer copy. |
| Can riders use the gate? | Observe typed-code or QR use and whether the rider waits for confirmation. | More than 25% fail or bypass the flow. Stop onboarding until the cause is fixed. |
| Is the deposit useful? | Compare declared trip cost with the bounded deposit and the actual wasted-trip cost. | A material unpaid dispatch loss remains. Change the target order segment or delivery arrangement. |

## Interview record placeholders

| Participant | Consent | Observed task | Exact quote with source | Willingness to pay | Follow-up |
| --- | --- | --- | --- | --- | --- |
| Pending | Pending | Pending | Pending | Pending | Pending |

The pre-existing [outside-testing record](OUTSIDE_TESTERS.md) remains separate. I have not invented new participants or results.

Before real-money use, the team needs a regulatory answer, a liquid supported asset, an off-ramp arrangement, operational security review and an explicit custody design. Those require external input. This document does not establish legal compliance.
