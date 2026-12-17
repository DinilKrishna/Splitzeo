# Splitzeo API

## API (/api, JSON, paise ints, dates YYYY-MM-DD)
Errors: `{error:{code,message,fields?}}`; VALIDATION_ERROR 400; GROUP_NOT_FOUND/MEMBER_NOT_FOUND/EXPENSE_NOT_FOUND 404 (malformed id == unknown id); MEMBER_NAME_TAKEN 409; MEMBER_IN_USE 409; INTERNAL 500. Nested resources always scoped by groupId (other group's id -> 404). Rate limit 300/min/IP, 20 group creates/hour/IP. Body limit 100kb. No group listing endpoint.
- POST /groups {name 1..60, members[1..30] names 1..40 unique ci} -> 201 {group}
- GET /groups/:id -> {group} (members by position, expenses date desc w/ shares)
- PATCH /groups/:id {name}
- POST /groups/:id/members {name} -> 201 {member} (position max+1)
- PATCH /groups/:id/members/:mid {name} (409 MEMBER_NAME_TAKEN)
- DELETE /groups/:id/members/:mid -> 204; 409 MEMBER_IN_USE if payer or in any share
- POST /groups/:id/expenses ExpenseInput -> 201 {expense}
- PUT /groups/:id/expenses/:eid ExpenseInput -> 200 {expense} (reconcileShares)
- DELETE /groups/:id/expenses/:eid -> 204
- PUT /groups/:id/expenses/:eid/shares/:mid/paid {paid:boolean} -> {expense}; payer share rejected 400; idempotent; paidAt=now|null
ExpenseInput: {title 1..100, amountPaise int 1..MAX, payerId, date, notes<=500, splitMode:'EQUAL', participantIds[]} | {..., splitMode:'ADVANCED', shares:{memberId:paise}}. Payer need not be participant. EQUAL requires total>=n (code EQUAL_TOTAL_TOO_SMALL in message/fields). Server recomputes shares with shared code. Create/update transactional.
Security headers: Referrer-Policy no-referrer; client meta robots noindex.
