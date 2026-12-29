# Supervised handover scheduling

Use a verified session and send X-PassItOn: 1 and JSON for writes. All routes are college scoped.

## Desk setup

College admins publish desks and future staffed slots. GET /api/desks lists local desks. POST /api/desks accepts a unique name, location, ISO weekdays (Monday 1 through Sunday 7), local opening and closing times and optional IANA time zone (default Asia/Kolkata).

    {"name":"Library","location":"Main lobby","weekdays":[1,2,3,4,5],"opensAt":"09:00","closesAt":"17:00","timeZone":"Asia/Kolkata"}

POST /api/desks/:id/slots accepts UTC timestamps at whole minutes and capacity from 1 to 100. Choose a future date. Intervals must fit one local operating day and cannot overlap at a desk. Adjacent slots are allowed.

    {"startsAt":"2030-01-07T04:00:00Z","endsAt":"2030-01-07T04:30:00Z","capacity":2}

GET /api/desks/:id/slots returns upcoming slots and remaining places without participant data. Availability is advisory until booking. Publication assumes the admin has arranged staffing. Desk and slot edits are not supported yet.

## Book a handover

Use the accepted request ID as the exchange ID. Legacy direct claims do not receive appointments.

1. The seller sends PUT /api/exchanges/:id/availability with {"slotIds":["<slot id>"]}. Send 1 to 20 distinct future slots. Replacing the list does not cancel a booking.
2. Either participant reads GET /api/exchanges/:id/appointments for slotIds, scheduleBy and the current appointment.
3. The buyer sends POST /api/exchanges/:id/appointments with {"slotId":"<slot id>"}. Success returns 201. A retry for the current slot returns 200 and the same appointment.
4. To move the booking before it starts, the buyer sends the same POST with {"slotId":"<new slot id>","previousId":"<current appointment _id>"}. A stale ID or full slot returns 409. The original booking survives a failed move.
5. Either participant may use the request cancel action before the appointment starts. This releases both the seat and listing. The normal reservation expiry worker skips scheduled exchanges.

The Item collection requires the unique partial index on appointment.slotId and appointment.seat. The application uses Mongoose automatic index creation. If disabled, provision this index before serving booking requests. Each booking replaces the appointment in one conditional listing write. No separate capacity counter is maintained.

## At the desk

Use the appointmentId from GET /api/items/requests. The appointment ID differs from the exchange ID. Staff can use GET /api/desks/:id/appointments for upcoming appointments within 24 hours and unresolved earlier appointments. Moderators and admins cannot supervise their own transactions.

GET /api/appointments/:id returns the current step in next. The participants and college staff can read an active appointment. After closure the same endpoint returns the private record to the two participants only. The appointment ID is its reference. The record documents user acknowledgments, not bank verification.

All actions below are POST requests under /api/appointments/:id. Use an empty JSON object unless a body is shown.

1. During the slot each participant calls /pass. Show the returned side and code to staff. The code expires after five minutes or at the end of the slot, whichever comes first. A replacement invalidates the earlier code.
2. Staff check the participant and item in person. Call /check-ins with {"side":"buyer","code":"<code>"} and repeat for the seller. For a device failure, verify identity manually and send {"side":"seller","manualReason":"Checked campus ID"} instead. The reason is audited. Do not include ID numbers or images.
3. After both check-ins the buyer calls /inspection with {"accepted":true}. To decline before settlement use {"accepted":false,"reason":"Damage not listed"}. A decline ends the request and keeps the item hidden until corrected and approved again.
4. For a sale the buyer pays the seller directly. Only the seller calls /payment after independently verifying receipt. Donations skip this step.
5. The seller hands over the item. The buyer calls /possession after receiving it.
6. Staff call /close. Both participants can retrieve the record using GET above.

If someone never attends, staff may call /no-show after the slot ends. It releases the reservation only when attendance is incomplete. After both check-ins staff can finish a delayed handover, but automatic expiry and cancellation stay disabled. If settlement or possession is disputed, stop the handover and report an issue immediately.

A 409 response means the current step, actor, pass or timing does not permit that action. Refresh the appointment before retrying. The backend returns a pass code suitable for a future QR display. No scanning UI is included.

## Report a problem

Use the accepted request ID as the exchange ID, including before booking. Only the buyer and seller can report an active exchange.

1. POST /api/exchanges/:id/issues with {"description":"The item is different from the listing."} (1–1000 characters). Do not include credentials, identity documents or payment details.
2. GET /api/exchanges/:id/issues shows the participants the issue history, including decisions. Only the reporter sees their original description here.
3. GET /api/staff/issues lists open reports for independent moderators and admins at the same college. The queue includes private descriptions. For the next 50 records use ?after=<last itemId>.
4. PUT /api/staff/issues/:id/resolve uses the issue ID and requires {"outcome":"resume","resolution":"Both parties confirmed the issue is settled."}. The resolution is visible to both participants and must be 1–500 characters. Leave the issue open if it is unsafe to proceed.

A report freezes one exchange immediately. Scheduling, expiry, cancellation, check-in, inspection, payment acknowledgment, possession confirmation, no-show release and closure are paused. Unused passes become invalid. The current seat stays reserved. Participants can still read the state.

- resume restores the previous step. An unbooked exchange gets its remaining scheduling time back. If a slot ended during review before both participants checked in, they have 24 hours to rebook.
- cancel is available only before inspection acceptance. It releases the seat and ends the request. The listing stays hidden until edited and approved again.

The service records decisions and acknowledgments. Any financial settlement must be handled directly by the participants. Completed exchanges cannot be reopened through this workflow.
