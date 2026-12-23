# Project overview and requirements

## Objective
Villa Sol Private Resort – Tagaytay is a fictional Philippine hospitality client. Build a live interactive demo for organic TikTok/IG/FB videos, sales calls and rapid rebranding for future Alipato clients. Target 5–7 days; prioritize polished workflows over production edge cases.

## Users
- Guest: checks availability and package price, submits a reservation and fictional receipt, gets a reference and summary without signing up.
- Demo admin: accesses their own isolated session with one click; reviews, approves, cancels and completes bookings; views occupancy and booked revenue.
- Alipato developer: updates configuration and deploys separate client instances.

## Three core screens
1. Guest page: resort name/location, photos and highlights, rates, monthly package-specific availability, guest details, guest count, add-ons, live total and required 50% downpayment, GCash/bank transfer demo receipt upload or a clearly fictional sample. A successful submission displays Pending — Awaiting Approval, a reference (e.g. VS-2026-0412), itinerary, total and balance.
2. Admin dashboard: four KPI cards, searchable/filterable booking table, status badges, details and receipt preview, one-click approval with clear feedback. Calendar and revenue refresh after successful approval.
3. Master calendar and revenue: month view with guest names/packages/statuses, date navigation, booking details and six-month booked revenue bar chart.

## Configuration assumptions
- Whole-resort exclusive use; one property per deployment.
- Included capacity 20, max 30; extra guests calculated as max(0, guest count - 20) at PHP 350 each.
- Day Tour: PHP 14,500, 08:00–17:00 same day.
- Overnight: PHP 18,500, 19:00–07:00 next day.
- 22-Hour Stay: PHP 22,000, 14:00–12:00 next day.
- Extra mattress PHP 500 each (max 5), videoke PHP 1,000 (0/1), grill PHP 500 (0/1).
- All business dates/times Asia/Manila; money PHP, en-PH; downpayment fixed 50% (round up to nearest centavo if needed).
- Prices, hours, amenities, images, capacity, add-on limits, identity, color palette and reference prefix live in config/resort.config.ts. A client-specific downpayment percentage requires a future schema change.

## Booking/business rules
Pending does not block availability; confirmed and completed do. Valid transitions: pending -> confirmed or cancelled, confirmed -> completed or cancelled. No auto-confirmation. No overlapping confirmed/completed time intervals per session; adjacent intervals allowed, no cleaning buffer in the MVP. Reject past start times for new guest bookings. Check both timing and guest capacity on server. Approval rechecks status and overlap atomically; losing conflicting approvals display a friendly conflict. Completion is allowed only after checkout. References are unique within sessions; duplicate requests are idempotent. The system never verifies payment automatically. A cancellation releases the interval and removes its booked value from metrics; refunds are out of scope.

## KPI definitions
- Monthly booked revenue: sum of confirmed/completed total booking values where check-in falls in selected Manila calendar month, not actual collected cash.
- Confirmed bookings: count of confirmed bookings checking in in selected month.
- Pending approvals: count of current session pending bookings regardless of date.
- Occupancy: distinct Manila calendar days intersecting confirmed/completed time intervals in month / days in month × 100. Do not count a checkout exactly at midnight as an occupied day; do not double-count days.
- Six-month booked revenue: current and prior five calendar months, using same revenue rule and zero-fill months without bookings.

## Acceptance criteria
On a fresh isolated session, guests see believable dummy bookings, submit one and receive a pending reference. In a second tab of the same browser, demo admin previews the receipt, approves the request and sees a confirmed badge, revised KPIs, blocked slot in guest calendar within five seconds, and correct master calendar event. Conflicting approvals fail safely. Reset restores fixtures without affecting another visitor. Desktop and mobile primary flows are polished; demo never processes real payments, real receipts or personal data.

## Out of scope
Payment gateway, automated verification, email/SMS, guest accounts, accounting/refunds, promo codes, multi-property SaaS, production auth and deployment for real clients. Keep these as post-MVP enhancements.
