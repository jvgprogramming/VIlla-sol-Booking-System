# Villa Sol demo rehearsal

## Recording setup

Run `npm run build` and `npm run start -- -H 127.0.0.1 -p 3000`. Use the same browser profile for the guest and admin tabs. Start the guest view first and wait for available dates before opening the admin tab. Use phone emulation around 390 × 844 for the guest, then 1440 × 960 for admin. Keep the browser chrome, developer tools and signed receipt URL off camera.

Reset only a disposable recording session. Select a future, available Day Tour in the current Manila month. If the remaining dates are full, advance a month and select that month on the dashboard as well. Note the starting booked revenue, pending count and confirmed count. Keep the fictional demo label visible throughout.

## 30-second recording plan

| Time | Screen action | Suggested narration |
| --- | --- | --- |
| 0–4 s | Resort cover and dates | “Still matching reservation messages to a spreadsheet?” |
| 4–11 s | Choose Day Tour, 22 guests and one mattress. Show the total and sample receipt. Submit. | “Choose a stay and see the price, including extras and deposit.” |
| 11–15 s | Hold on the pending reference. Cut to the matching admin row. | “Each request gets a reference for review.” |
| 15–20 s | Open Details, show the DEMO watermark and approve. | “Review the sample receipt and approve the booking.” |
| 20–27 s | Show the confirmed badge, revised metrics, master calendar and blocked guest date. | “The dashboard and guest calendar now reflect the reservation.” |
| 27–30 s | End card with the fictional demo label | “Ask Alipato Solutions for a resort booking demo.” |

Use cuts between prepared shots. This is a suggested edit duration. Network and form entry time vary.

## Check before a second take

- With the default config, the Day Tour costs ₱14,500 plus ₱700 for two extra guests and ₱500 for a mattress. Expect ₱15,700 total, ₱7,850 deposit and ₱7,850 balance.
- Submission adds one pending request. Approval removes it from pending, adds one confirmed booking and adds ₱15,700 of booked value in the arrival month. This represents booking value only. Occupancy changes only for newly occupied days.
- On the guest page, the same Day Tour date should show Booked. The overnight package may still be available because it starts at 19:00.
- Close the dialog, reset the disposable session and check that ten sample bookings return. Never reset a session containing anything you need to keep.

## Rebranding one fictional property

1. Edit `config/resort.config.ts` for the property name, category, location, reference prefix, palette, cover, amenities, capacity, schedule and rates. Store amounts as integer centavos. Keep Asia/Manila and the PHP currency conventions for this demo.
2. Put original or licensed imagery in `public/images/` and update the cover path and descriptive alt text. Review the icon order in `app/page.tsx` and `components/guest/reservation.tsx` if reordering amenities or packages.
3. Preserve package keys day, overnight and full when changing display names. Adding a new package or add-on also requires reviewing the form, pricing schema, fixtures and tests. Keep the 50% rule aligned with the generated database column.
4. Review `app/layout.tsx`, the footer and `app/globals.css` for attribution, contrast and typography. Keep the DEMO receipt watermark, fictional addresses and disclosure. Use a separate project, secrets and cookie namespace for each independent environment.
5. Update expected prices and labels in tests, run the checks in the README and use a fresh session. Existing bookings retain their saved rate and schedule snapshots.

A real client rollout requires separate authentication, data, retention and payment decisions. Keep this fictional demo isolated.
