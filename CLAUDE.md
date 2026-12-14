# Yogasphere handoff

The GitHub repository is `pabbapriyatham/yoga-conncect`. Use the core worktree or its published feature branch for the newer marketplace implementation. The second feature branch preserves the separate scheduling UI and browser tests.

## Local worktrees

- `D:/Developer-Workspace/GitHub/Repositories/YOGA broad-core` contains the marketplace API, messaging, availability, admin review, payment code, and staging Render configuration.
- `D:/Developer-Workspace/GitHub/Repositories/YOGA broad` contains the separate scheduling UI and browser test work, and the internal audit reports.
- Start the audit review with `YOGASPHERE_PRODUCTION_READINESS.md` and `YOGASPHERE_FEATURE_COMPLETION_MATRIX.md` in the second worktree.

## Release status

The December 8 audit verified 75 isolated backend checks, 20 PostgreSQL scheduling cases, and 33 payment cases using mocked Razorpay. The public homepage rendered, but the instructor directory timed out. Release verification still needs the actual Yogasphere Render workspace, the deployed commit and DB target, and a successful public directory smoke test.

For code review, use an isolated database and simulated payment, email and SMS integrations. Keep live credentials and internal audit material out of public commits. Treat the staging Blueprint as a separate deployment configuration and confirm the target service and environment before using it.
