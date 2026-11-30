# IMD-225 · final frontend decision

- Run: RUN-120A · Part 2 · Owner: Het Lathiya · Points: 0
- Status: recorded; PR review pending
- Base commit: `465607018f4c7ccb60ec67353f3ece73c7322f0b`
- Traces: IMD-225, RUN-119, RUN-120A, RUN-120B

`docs/spec/DECISION_REGISTER.md` records the operator-supplied decision that the final deployed
frontend is `apps/demo-web`, using the team design. Rollout adds its source in RUN-119, deployment
plumbing in RUN-120A and any-city screens plus smoke/axe tests in RUN-120B, then switches staging
before production. `<ENV>_WEB_APP_DIR` defaults to `apps/web`; that app remains the tested
reference, and rollback unsets the variable.

Acceptance: verified by reading the single IMD-225 row against the run prompt. This part changes
only the decision register and this record. `git diff --check`: exit 0, no output. The deployment
verification is recorded in `IMD-225-deploy-switch.md`; full repository checks run in PR CI.

Blockers: none for recording the decision. Proposed decisions: none.
