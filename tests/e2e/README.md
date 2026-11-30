# End-to-end tests

These tests drive the real app in a browser. They do not start the app for you.

1. Start the app against the LOCAL test database (never the live one), for example on port 3128:
   ```
   source <your dev.env>      # sets DATABASE_URL (must contain openrate_dev or openrate_test), SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD
   export BETTER_AUTH_URL=http://localhost:3128 APP_URL=http://localhost:3128
   npx next dev -p 3128
   ```
2. In another terminal, with the same env values set (the tests read `DATABASE_URL`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`):
   ```
   npm run test:e2e
   ```
   To test an app on another address, set `E2E_BASE_URL`.

Notes: tests run one at a time in a fixed order because they share one database. Every test makes its own
people and organizations (names carry a per-run tag), so old data never matters. The database helper refuses to
connect unless `DATABASE_URL` contains `openrate_dev` or `openrate_test`. Failures keep a trace in `test-results/`.
