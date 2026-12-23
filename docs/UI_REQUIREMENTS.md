# UI and visual requirements

## Visual identity
Premium, warm hospitality guest experience; crisp executive admin dashboard. Villa Sol Private Resort, Tagaytay, Cavite. Forest green #285C4D, sand #D4B483, warm off-white #F8F6F1; strong contrast for essential text. Use one readable type family, consistent 8px-based spacing, subtle borders, modest shadows and minimal animation. Avoid filler badges, decorative text, overcrowding and lorem ipsum. Use original/licensed resort imagery; label fictional demo. Use no real payment identifiers or receipts.

## Screen 1 — Public booking
- Desktop: resort cover/photo, name, location, capacity, swimming pool, kitchen, videoke, parking and Wi-Fi; package cards, calendar and booking summary/form with clear reading order.
- Mobile: single column; compact header, resort highlights, package selector, calendar, guest details, add-ons, summary and submit. Use adequately sized tap targets and keep CTA/summary visible without obstructing inputs.
- Calendar: selected month/year, prev/next, selected package and schedule, clear Available/Booked/Past or unavailable legend with text + color. Availability depends on selected package time interval. Pending is not blocked; recheck on submit/approval.
- Fields: guest name, fictional email, optional phone, date, package, guest count, add-ons, optional notes, payment method, upload or choose fictional sample receipt. Extra guest charges derived automatically. Format amounts in PHP.
- Price summary: base rate, each add-on subtotal, total, 50% downpayment, remaining balance. Recompute server-side on submit. Do not ask for real money.
- Confirmation: booking reference, status Pending — Awaiting Approval, schedule, amount and remaining balance, next step. Prevent double submit; errors should preserve input where possible.

## Screen 2 — Admin dashboard
- Desktop-first, clean sidebar (Overview, Bookings, Calendar) and header with current month, demo and reset controls. Demo admin button visible on guest page.
- KPI grid: Monthly Booked Revenue, Confirmed Bookings, Pending Approvals, Occupancy Rate. Show selected month clearly; pending count scope is all current pending bookings.
- Table: guest name, reference, date/time, package, guests, amount, payment method, status, actions. Search guest name/reference; filter status.
- Status badges: Pending amber, Confirmed green, Completed blue, Cancelled neutral/red; include readable labels. Use sorted, responsive table and mobile fallback.
- Details/approval dialog: guest details, schedule, total/deposit, watermarked fictional receipt preview, Approve Booking action. Disable during mutation; show success after server confirms or conflict error if slot unavailable. Cancel/complete require allowed transitions; completion after checkout.
- Data changes update KPI/table without a full page reload.

## Screen 3 — Master calendar & revenue
- Full month calendar with guest names and package/time; confirmed/completed occupancy distinguishable from pending; cancelled not treated as occupied.
- Clicking event opens scoped details; navigate months; show empty states.
- Six-month bar chart, PHP tooltip/labels, clear current + previous five months, zero-fill no-booking months; booked revenue label (not collected cash). Place chart on calendar screen and optionally a compact chart on admin overview without duplicate data logic.

## Interaction and QA
Skeletons for initial loading; actionable errors; empty states; toast notifications for submission and approval; modal focus and keyboard support. Test phone portrait width ~390px and desktop ~1440px; check text overflow, table columns, calendar tap targets, sufficient contrast and reduced-motion preferences. Use real-looking fictional names and sample receipts with prominent DEMO watermark. A live approval should visibly change status, KPI and public calendar within five seconds, without fake animations or hardcoded stats.
