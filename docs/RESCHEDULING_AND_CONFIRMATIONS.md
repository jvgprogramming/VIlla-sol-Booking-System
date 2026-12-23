# Villa Sol • Rescheduling and guest confirmations

## Demo checkpoint, 23 December 2026

Guests can request or withdraw a date change in My bookings. Staff can approve, decline or initiate a direct move by dragging a calendar entry or using booking details. Both portals show package availability before submission. The original dates remain in place until the move succeeds. Staff can record a simulated deposit and balance. Guests can print versioned confirmations and payment acknowledgments. Open guest details refresh every ten seconds while visible.

The booking activity migration is applied to the connected demo database. To run the extended Chrome workflow, set TEST_RECOVERY=1 before running the existing end-to-end tests.

The current demo allows booking approval independently of deposit verification. Before real use, decide whether to require a deposit, separate guest and staff access, retain records beyond the demo session, reconcile real transactions and handle rejected payments and refunds. Notifications and QR verification remain planned.

The sections below describe the broader proposal. Keep Villa Sol's teal palette and Inter type.

## What guests should always be able to answer

1. Is my stay reserved, and for which dates?
2. What amount has the resort acknowledged, and what do I still owe?
3. If I asked to move, which dates are currently valid?

Keep these answers on **My booking**, accessible from the success screen and a **My bookings** link on the guest page. Show only the current session's stays. Include a reference, Manila arrival and departure, package, guest count, total, payment history, balance, change history and available actions. Refresh an open page after a change, and check every five seconds while approval or review is outstanding and the page is visible. Show the last successful update and a retry action if refresh fails.

### Example guest view

> **Confirmed · Day Tour · VS-2026-1234**  
> December 27, 2026 · 8 AM to 5 PM · Manila time  
> Total ₱14,500 · Deposit verified ₱7,250 · Balance ₱7,250  
> **Change requested** for December 30. Your December 27 reservation is still confirmed.  
> Download confirmation · View deposit acknowledgment · Withdraw request

This example assumes 20 guests, no extras and a verified fictional deposit. The requested date remains available to others until the change is committed.

## Three independent records

| Record | States or calculation | Meaning |
| --- | --- | --- |
| Reservation | Pending, confirmed, completed, cancelled | Confirmed reserves a slot. Completed means the stay ended. |
| Payment | Submitted, verified or rejected per payment | Count verified amounts only. Show deposit met, remaining balance or paid in full from those amounts. |
| Date change | Requested, approved, declined, withdrawn, expired or superseded | An open request never replaces the current reservation status. |

Uploading an image only records a submission. The existing 50% downpayment field is the required amount. Do not infer money received from that field, an uploaded image, approval or completion. Existing records with no verified amounts need a review label. Booked revenue remains the existing stay-value metric, separate from collected payments.

## Guest and staff date changes

**Guest flow.** Open My booking → Request date change → choose an available arrival → compare old and proposed check-in and checkout times, price and payment credit → submit. Show the existing date prominently. Allow withdrawal while awaiting review. A decline includes an explanation and a way to pick a different date.

**Admin review.** Show a change-request badge in Overview, the booking row and Details. Filter requests separately from first-time approvals. In Details, show the proposed dates beside the current dates, the reason, existing payment credit and any conflict. Approve or decline without asking the guest for another deposit.

**Admin calendar.** Start with the existing FullCalendar master calendar. Show a drag handle on eligible stays, preview the target dates and highlight conflicts. Dropping opens a review dialog. Restore the saved position until the server accepts the change. Show old and new dates, package times, guest, reference, amounts and a guest-agreement field. Escape and Cancel leave the reservation untouched. Include a **Reschedule** action with a date picker in Details for keyboard, touch and the mobile agenda. Both paths call the same service. Keep the custom Overview grid clickable for Details.

| Current stay | Suggested first-release rule |
| --- | --- |
| Future pending | Allow changing the requested date. It stays pending and does not block availability. |
| Future confirmed | Guest requests need staff approval. Staff may record an already agreed move with a reason. Otherwise send a proposal for guest acceptance. Preserve the confirmed slot until both parties agree. |
| Already started, completed or cancelled | Read-only for date changes. Explain why and offer a new booking when appropriate. |

**Proposed limits.** One open request per reservation. Date changes only, same package, schedule, guest count, extras and original price. No new fees or automatic refunds. Keep the reference and verified payment records. A different package, repricing, cutoff or fee requires a separate business decision. Do not let staff move a confirmed guest without recorded agreement.

## Documents and notification rules

| Event | Guest receives |
| --- | --- |
| Request submitted | Request acknowledgment with reference and “Awaiting approval. Your date is not reserved yet.” |
| Payment verified | Numbered payment acknowledgment for the actual verified amount, method, verification time, booking reference, cumulative payments and balance. Rejected proof shows a reason and resubmission action. |
| Booking approved | Downloadable booking confirmation with dates, package, guest count, price breakdown, verified amount, balance, reference, issue time and revision. |
| Final payment verified | Payment receipt showing the final payment and a zero balance. Only then show “Paid in full.” |
| Date change approved | Revised confirmation under the same booking reference. Record the old and new dates and mark the previous version superseded in the portal. Preserve historical payment receipts. |
| Change declined or withdrawn | Current dates stay visible. No replacement confirmation. |
| Cancellation | Mark the confirmation cancelled. Keep the payment history. Cancellation alone does not imply a refund. |

Start with a printable page and **Save as PDF**. Watermark every demo document **DEMO • No real payment**. Keep raw uploaded receipts private. A downloaded document is a dated snapshot. Its verification link should show the current revision and status after authorized access, including if the document is obsolete. Do not treat a predictable booking reference as authorization.

In the demo, use an in-app activity feed and status refresh. The current session expires after 24 hours and reset clears data. Explain this before download. Real guest access would require persistent storage, separate authenticated staff and guest access, verified contact details, independent payment reconciliation and reliable delivery with retries. Only send real email or SMS after that production scope is approved.

## Implementation sequence

1. **Payment history and My booking.** Add booking-linked payment records for deposit and balance, with unique transaction identifiers, amounts in centavos, evidence links, review state, reviewer and timestamps. Capture a separate verified amount. Require verification of at least the deposit before confirming new requests. Let staff record and verify the balance separately. Preserve historical data without guessing payment states. Add printable, versioned confirmations and payment acknowledgments.
2. **Date-change service.** Add a booking revision, a change-request record, and dated audit events for submissions, decisions and direct moves. Store old and proposed intervals, actor, consent, reason and expected revision. Reuse the existing Manila package rules and verified demo-session scope. Use an idempotency key for each decision. Close obsolete requests on cancellation, direct edits, or expiry.
3. **Guest request and admin review.** Build the date picker, comparison dialog, status badges, approval queue and guest activity history. Verify these flows before adding drag gestures.
4. **Drag and drop.** Add the matching FullCalendar interaction package if needed. Convert the proposed calendar day to the package's actual Manila interval on the server. Disable resizing. Handle overnight and 22-hour stays across month boundaries. Refresh the master calendar, dashboard, guest availability and confirmation after commit.
5. **Production follow-up.** Decide notification channel, cancellation and refund policy, allowable notice period, who can override a policy and how real payments are verified. Keep this separate from the demo.

### Save a move safely

Within one transaction, validate access, lock the booking, check its expected version and eligible state, and recheck the proposed interval against other blocking reservations, excluding the booking itself. Do not reuse the new-booking quota check for a move. Keep the database overlap constraint as the final guard. Update the existing booking in place, record the decision and history, and create the revised confirmation record together. Commit before showing success or queuing notifications. Do not cancel and recreate the original booking.

On conflict, keep the original dates and payment history and offer a new date. On a timeout, reload the authoritative booking and decision before retrying. Avoid duplicate receipts, confirmations or notifications on retries. If a requested date passes or another confirmed stay takes it, flag the request as unavailable and preserve the original stay.

### Acceptance checks

- A pending guest can see a reference but cannot download a confirmed voucher.
- A submitted screenshot does not mark a payment verified. A verified deposit does not imply paid in full. A completed stay does not automatically clear the balance.
- Two simultaneous moves into one exclusive slot yield at most one successful confirmed move. The other guest keeps their original stay.
- Declining, withdrawing, cancelling a drag and losing connectivity never silently release a confirmed stay.
- A move preserves the reference and payment history, updates occupancy and revenue in the correct months and makes the old voucher visibly obsolete in the portal.
- Keyboard and touch users can complete the same move without dragging. Test a month-end overnight stay, a 22-hour stay and adjacent non-overlapping stays.
- A different or expired demo session cannot view a booking, approve a change or retrieve a document.
