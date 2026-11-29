# IMD-221 · provider-chain-live-results part (course docs refresh)

- Card: IMD-221 course deliverables (0 points)
- Run id: RUN-110A
- Owner: Malhar (Malhar Mer)
- Status: PR_OPEN candidate on `chore/deploy-prep-docs`
- Base commit: 03bd855 (on `main`)
- Traces to: IMD-221, IMD-222, IMD-223; reports of RUN-104 and RUN-107

## Changed files

- `docs/course/README.md`: rows 05 to 09, 14 (slides) and 15 (contribution) filled in from the RUN-099 and RUN-102 part records; row 10 stays "not recorded"
- `docs/course/03-system-design.md`: Groq in the deployment diagram and the SSM list, the provider order in the component table and the generation sequence, the ORS host `api.heigit.org`
- `docs/course/04-object-design.md`: `GroqProvider` and `get_groq_provider` in the provider class diagram, the provider-chain text, the ORS host
- `docs/course/06-system-testing.md`: live local results of RUN-104 and RUN-107 (table, screenshots, limits)
- `docs/course/09-non-functional-testing.md`: live latency, reliability and quota observations

## Commands

- Relative-link check over the changed documents (script in the run): `broken links: 0`
- Mermaid render check: not run (no renderer installed locally; GitHub renders the blocks)

## Acceptance

- **Provider chain Gemini → Gemini fallback → Groq → rule-based, as in the code: verified** by reading `app/ai/providers/gemini.py` (fallback model), `app/generation/pipeline.py` `try_groq` and `app/ai/factory.py` `get_groq_provider`.
- **Live results copied from the two reports, including the Bundi and Lisbon failures and open N4: verified** by reading against the reports.
- **Mermaid blocks render: not verified**.

## Proposed decisions

none

## Open issues

- N1 and N3 are merged but not re-run live. N4 is open.

## Blockers

none
