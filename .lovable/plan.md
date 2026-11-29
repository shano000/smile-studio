# Change the admin sign-in details

## Goal
Change the admin email and password used at /admin to the new details the user chose.

## Steps
1. Open the secure form for `WAYS_ADMIN_EMAIL` and `WAYS_ADMIN_PASSWORD`. The user enters the new email and password there themselves, so the values never appear in chat, code or the browser files.
2. Check that /admin still loads and that signing in with the new details works in the preview.
3. Remind the user to publish so the live site at francisgibson.xyz uses the new details.

## Notes
- No code changes are needed. The login already reads both settings on the server only.
- The password was typed into the chat, so treat it as exposed. A demo-style password is easy to guess. If this login protects real orders or customer data, a stronger password is better.
