# MedQueue implementation handoff

Use this file to resume implementation in a later session. Work one phase at a
time, run its listed checks, and pause for review before moving to the next
phase.

## Completed

- **Shared contracts:** `common` is a root npm workspace. Ticket and
  consultation enums live in `@med-queue/common`; keep service-to-service
  contracts there rather than duplicating them.
- **Domain foundation:** pure ticket transition lookup and ETA calculation are
  in `backend/src/domain/`. Tests cover legal/illegal transitions, ETA ordering,
  emergencies, absences, overruns, and called tickets.
- **Mongoose models:** Clinic, Specialty, ConsultationDay, Ticket, and
  TicketTransition are defined under `backend/src/models/`. Each follows the
  attrs/document/model + `build()` pattern. Doctor is a User discriminator in
  the same collection.
- **Clinic request API:** doctors can submit requests; admins can list,
  approve, and reject them. Approval creates a Clinic and has a retryable
  provisioning state. Routes are mounted at `/api/clinics`.
- **Checks last run:** `npm run build` and `npm run test --workspace
  @dz-medqueue/backend` passed (13 tests).

## Remaining work, in dependency order

### 1. Provision staff accounts securely

- Doctors and admins cannot register through the public registration endpoint;
  it intentionally accepts patients only.
- Decide and implement a trusted onboarding/bootstrap method for Doctor,
  Secretary, and Admin accounts. Never allow users to grant themselves staff
  roles through registration.
- Test that public registration cannot create staff/admin accounts and that
  provisioned roles work with authentication/RBAC.

### 2. Serialized command pipeline

- Add a command receipt/idempotency model keyed by consultation day and
  client-supplied command ID.
- Serialize all state-changing operations per day (Redis lock or BullMQ
  per-day processing); retries and concurrent submissions must not duplicate
  work.
- Implement the single I/O transition function: validate with the domain
  transition table, conditionally update using `_id` + expected status, reject
  `modifiedCount === 0`, and write a TicketTransition audit record.
- Allocate ticket sequence numbers using atomic `$inc` on ConsultationDay.
- Keep arrival/check-in as an attribute update, not a status transition.
- Recompute ETAs and update affected notification jobs/broadcast state as part
  of the serialized mutation flow.
- Ensure terminal tickets release the active-patient/day uniqueness constraint.
- Test duplicate command IDs and competing commands for the same day.

### 3. Consultation-day and ticket API

- Add validated, role-protected endpoints to create/open/close consultation
  days, take a normal ticket, insert an emergency, call next, start, finish,
  mark absent, check in, and retrieve a patient's own ticket.
- Controllers must call the command layer; do not write ticket status directly
  from controllers.
- Enforce clinic/staff ownership, patient ownership, day status, capacity, and
  one active ticket per patient/day.
- Verify order is `(priorityRank ASC, seq ASC)` and an emergency does not
  preempt a called or in-consultation ticket.
- Add focused route/controller tests, including patients being unable to view
  another patient's ticket.

### 4. BullMQ background jobs

- Replace queue-server's legacy `bull` v4 queue with BullMQ and configure Redis
  connections/deployment consistently.
- Implement absence timers (`absence:<ticketId>`) relative to `calledAt`.
  Workers must re-read state and submit a serialized `markAbsent` command;
  they must not update ticket status directly.
- Implement ETA notifications (`notify:<ticketId>`), rescheduling them after
  ETA recalculation. Skip stale jobs and make notification delivery
  idempotent.
- Fire position-based notifications after recalculation from current database
  state.
- Test stale jobs, timer removal, rescheduling, and duplicate execution.

### 5. Reconciliation

- Add an idempotent repeatable job that submits corrections through the same
  command path, restores missing/stale jobs, recomputes ETAs, logs corrections,
  and flags consultations that exceed their expected duration.
- Resolve the close-of-day rule before implementation: the brief says leftover
  `EN_ATTENTE` tickets expire, but the strict transition table has no `EXPIRED`
  state or waiting-to-expired transition. Decide whether expiry maps to
  `ABSENT` or whether the state machine must be deliberately extended.
- Test that running reconciliation more than once makes no duplicate
  corrections/jobs.

### 6. Realtime delivery

- Use the existing authenticated Socket.IO server for ticket/dashboard rooms
  and events.
- Add Redis Socket.IO adapter/pub-sub for fanout across backend replicas.
- Broadcast recalculated ticket state after every relevant command.
- Test authorization for patient-specific streams and cross-replica delivery.

### 7. QR and check-in

- Add QR generation with the free `qrcode` package. Encode only the opaque
  ticket token in the tracking URL; do not include personal data or ETA.
- Add the live tracking page/API stream and secretary check-in route.
- Check-in changes only `arrived`; it does not change ticket status.
- Test QR payload shape and that invalid tokens cannot reveal another patient's
  ticket.

### 8. Specialty CSV import

- Add the staff-only import endpoint using `csv-parse` and `zod`.
- Validate rows independently, upsert by specialty code, and return a per-row
  error report without aborting the whole import.
- Test valid rows, malformed rows, duplicate codes, and partial success.

### 9. Final integration and deployment verification

- Add integration coverage for concurrent call-next/emergency insertion,
  command retries, jobs, and reconciliation.
- Check structured logs include `dayId` and `ticketId` for commands and jobs.
- Update Kubernetes manifests/configuration for BullMQ, Redis fanout, and any
  new required environment variables.
- Run backend and queue-server builds/tests and verify startup/readiness against
  the local Kubernetes setup.

## Current route and compatibility notes

- Existing auth routes are mounted at `/api/auth`.
- Clinic request routes are mounted at `/api/clinics`; clinic creation is
  admin-approved rather than public/direct.
- `common/src/types/ticket.ts` still contains legacy ticket statuses alongside
  the new consultation statuses. Migrate consumers deliberately; do not remove
  the legacy enum until all references are updated.
- The queue-server currently uses Bull v4 and has no job processor. NATS
  Streaming is also present; retain or remove it only when its existing event
  consumers have been accounted for.
- Clinic capacity behavior should be confirmed against the clinic-model
  comment: whether emergencies bypass daily capacity.

## Resume point

Start with **Phase 1: staff account provisioning**, then pause for review. Do
not implement ticket controllers until Phase 2 provides the serialized command
path.
