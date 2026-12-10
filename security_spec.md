# Royal PG Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity & Role Escalation Prevention (`users`)**: A standard student user cannot self-assign `role: "owner"` upon creating or updating `/users/{userId}`. Only a verified bootstrapped admin (`reddytest39@gmail.com`) or a UID present in `/admins/{uid}` may hold or assign `role: "owner"`.
2. **PII Isolation (`users`, `students`)**: Personal contact information (`email`, `mobile`) in `/users/{userId}` and `/students/{studentId}` can only be read (`get` or `list`) by the document owner (`resource.data.uid == request.auth.uid` or `resource.data.userId == request.auth.uid`) or a verified admin (`isAdmin()`).
3. **Relational Integrity (`students`, `bookings`, `monthly_rent`, `payments`, `complaints`, `notifications`)**:
   - A `Student` record cannot be created unless the referenced `/rooms/$(incoming().roomId)` exists.
   - A `Booking` record cannot be created unless both `/rooms/$(incoming().roomId)` and `/students/$(incoming().studentId)` exist.
   - A `MonthlyRent`, `Complaint`, or `Notification` record cannot be created unless `/students/$(incoming().studentId)` exists.
   - A `Payment` record cannot be created unless both `/monthly_rent/$(incoming().rentId)` and `/students/$(incoming().studentId)` exist.
4. **Mathematical Rent Invariant (`monthly_rent`)**: Every write to `/monthly_rent/{rentId}` must satisfy `remainingBalance == monthlyRent - amountPaid`, `amountPaid >= 0`, `amountPaid <= monthlyRent`, and `availableBeds == bedCapacity - occupiedBeds` on `/rooms/{roomId}`.
5. **Terminal State Locking (`monthly_rent`, `payments`, `complaints`)**:
   - A student cannot modify a `MonthlyRent` record once `paymentStatus == 'Paid'`.
   - A `Payment` with `status == 'Success'` is locked against non-admin mutations.
   - A student cannot modify a `Complaint` once `status == 'Resolved'`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time` on creation, and `createdAt` must remain immutable while `updatedAt == request.time` on updates.

## 2. The "Dirty Dozen" Payloads

1. **Payload 1 (Self-Assigned Owner Privilege Escalation)**: Authenticated non-admin creates `/users/attacker_1` with `role: "owner"`.
2. **Payload 2 (Unverified Admin Email Spoofing)**: Attacker with `email: "reddytest39@gmail.com"` but `email_verified: false` attempts to create a room in `/rooms/room_101`.
3. **Payload 3 (Shadow Field Injection on Student)**: Admin or user updates `/students/stu_1` including an undeclared field `"isVerified": true`.
4. **Payload 4 (PII Leak via Unauthorized Student Get/List)**: Student A (`stu_a`) attempts to read `/students/stu_b` belonging to Student B.
5. **Payload 5 (Orphaned Payment Creation)**: User attempts to create `/payments/pay_999` referencing non-existent `/monthly_rent/ghost_rent`.
6. **Payload 6 (Broken Rent Arithmetic Invariant)**: Payment update sets `monthlyRent: 8500`, `amountPaid: 4000`, `remainingBalance: 0` (violating `remainingBalance == monthlyRent - amountPaid`).
7. **Payload 7 (ID Poisoning / 2KB Document ID)**: Attacker attempts to create `/complaints/{200_char_id}` or ID containing spaces/slashes.
8. **Payload 8 (Value Poisoning on Whitelisted Update Field)**: Student updates `photoUrl` on `/students/stu_1` with a 2,000-character string or integer `12345`.
9. **Payload 9 (Immortal Field Mutation)**: User updates `/complaints/cmp_1` and alters `createdAt` or `userId`.
10. **Payload 10 (Terminal State Bypass on Resolved Complaint)**: Student attempts to update `description` on `/complaints/cmp_resolved` when `existing().status == 'Resolved'`.
11. **Payload 11 (Forged Client Timestamp)**: User creates `/complaints/cmp_new` with a past or future `createdAt` timestamp instead of `request.time`.
12. **Payload 12 (Cross-Tenant List Scraping on Payments)**: Student A runs an unscoped `list` query on `/payments` without filtering `userId == request.auth.uid`.
