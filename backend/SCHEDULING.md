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

Check-in, no-show resolution and handover completion are pending. Once a slot starts the booking remains reserved for those steps. Do not run a live pilot until these workflows are available.
