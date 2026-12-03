# Board issue list (one issue per task part)

Generated in IMP-102 (step 7) from the "Owners and parts" row of every card in [docs/spec/TASK_REGISTER.md](../spec/TASK_REGISTER.md), for the team to import into the GitHub Projects board. Each row is one issue: the title is `IMP-NNN · <part text as written on the card>` (`IMP-NNN · whole task` for a single-owner card), assigned to the part owner and labelled `sprint-N` and `points-X`. Status `done` marks a part whose part record is on `main` (merged); `cut (IMD-65)` marks a part of a cut extension card; every other part is `open`, with its owner as assignee. Statuses refreshed in RUN-059 (12 November 2026) from the part records in `docs/progress/parts/` on `main`; issues on the board are closed by hand.

**197 parts** across **119 cards**, **460 points**.

| Sprint | Parts | Points | Done |
| --- | --- | --- | --- |
| 1 | 21 | 47 | 19 |
| 2 | 24 | 59 | 23 |
| 3 | 26 | 75 | 25 |
| 4 | 26 | 63 | 21 |
| 5 | 25 | 63 | 0 |
| 6 | 30 | 75 | 0 |
| 7 | 33 | 62 | 0 |
| 8 | 12 | 16 | 0 |
| **Total** | **197** | **460** | **88** |

Labels to create before the import: `points-0`, `points-1`, `points-2`, `points-3`, `points-4`, `points-5`, `points-6`, `sprint-1`, `sprint-2`, `sprint-3`, `sprint-4`, `sprint-5`, `sprint-6`, `sprint-7`, `sprint-8`.

Creating the board and issues with `gh` needs the project scope (`gh auth refresh -s project`).

Imported in IMP-102 (RUN-003b) into the board https://github.com/users/het-lathiya/projects/1 ("Group12 delivery board", linked to `het-lathiya/Group12`). The column Issue is the issue number in `het-lathiya/Group12`; the two `merged` rows are closed with a comment naming their pull request.

## Issues

| # | Issue title | Assignee | Owner | Labels | Status | Issue |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | IMP-101 · Repo tree, Makefile, toolchain pins, the project rules (docs/guides/project-rules.md), progress folders | kirtan-S111 | Kirtan | sprint-1, points-2 | done | #7 |
| 2 | IMP-101 · API pyproject (ruff, mypy, pytest) and test socket guard | het-lathiya | Het | sprint-1, points-1 | done | #8 |
| 3 | IMP-102 · whole task | kirtan-S111 | Kirtan | sprint-1, points-2 | done | #9 |
| 4 | IMP-103 · whole task | manalPatel2557 | Manal | sprint-1, points-2 | done | #10 |
| 5 | IMP-104 · whole task | Manasvi1704 | Manasvi | sprint-1, points-5 | done | #11 |
| 6 | IMP-105 · whole task | Malhar1112-v | Malhar | sprint-1, points-1 | done | #12 |
| 7 | IMP-106 · SQL migrations 0001-0006 through Alembic, constraints and indexes | Malhar1112-v | Malhar | sprint-1, points-3 | done | #13 |
| 8 | IMP-106 · ORM models, schema-drift test, test database fixture | jeelfefar2141 | Jeel | sprint-1, points-2 | done | #14 |
| 9 | IMP-107 · whole task | jeelfefar2141 | Jeel | sprint-1, points-2 | done | #15 |
| 10 | IMP-108 · whole task | het-lathiya | Het | sprint-1, points-2 | done | #16 |
| 11 | IMP-109 · whole task | Assassin-byte | Krrish | sprint-1, points-4 | done | #17 |
| 12 | IMP-110 · whole task | Nidhi9864 | Nidhi | sprint-1, points-5 | done | #18 |
| 13 | IMP-111 · whole task | manyarana | Manya | sprint-1, points-2 | done | #19 |
| 14 | IMP-112 · whole task | kirtan-S111 | Kirtan | sprint-1, points-5 | done | #20 |
| 15 | IMP-113 · GitHub, Vercel, Render, Supabase accounts and secrets register | kirtan-S111 | Kirtan | sprint-1, points-1 | done | #21 |
| 16 | IMP-113 · OpenRouteService key and email sender | Junaid-Kureshi | Junaid | sprint-1, points-1 | done | #22 |
| 17 | IMP-113 · Gemini API key, model ID and data-use terms | Nidhi9864 | Nidhi | sprint-1, points-1 | done | #23 |
| 18 | IMP-114 · Run stakeholder interviews round 1 | Junaid-Kureshi | Junaid | sprint-1, points-2 | open | #24 |
| 19 | IMP-114 · Interview guide and recorded findings | Assassin-byte | Krrish | sprint-1, points-1 | open | #25 |
| 20 | IMP-115 · whole task | Malhar1112-v | Malhar | sprint-1, points-3 | done | #26 |
| 21 | IMP-199 · whole task | kirtan-S111 | Kirtan | sprint-1, points-0 | done | #27 |
| 22 | IMP-201 · whole task | kirtan-S111 | Kirtan | sprint-2, points-3 | done | #28 |
| 23 | IMP-202 · whole task | jeelfefar2141 | Jeel | sprint-2, points-2 | done | #29 |
| 24 | IMP-203 · whole task | manalPatel2557 | Manal | sprint-2, points-3 | done | #30 |
| 25 | IMP-204 · whole task | manalPatel2557 | Manal | sprint-2, points-4 | done | #31 |
| 26 | IMP-205 · Place import pipeline with provenance and quality gate, category vocabulary | Malhar1112-v | Malhar | sprint-2, points-4 | done | #32 |
| 27 | IMP-205 · Places repository, destinations/categories API, basic place search (API-16) | jeelfefar2141 | Jeel | sprint-2, points-3 | done | #33 |
| 28 | IMP-206 · Lead curation of destination 1, load and quality report | jeelfefar2141 | Jeel | sprint-2, points-4 | done | #34 |
| 29 | IMP-206 · Opening hours and prices with sources | Malhar1112-v | Malhar | sprint-2, points-4 | done | #35 |
| 30 | IMP-207 · whole task | manyarana | Manya | sprint-2, points-2 | done | #36 |
| 31 | IMP-208 · whole task | Nidhi9864 | Nidhi | sprint-2, points-2 | done | #37 |
| 32 | IMP-209 · whole task | Junaid-Kureshi | Junaid | sprint-2, points-2 | done | #38 |
| 33 | IMP-210 · whole task | het-lathiya | Het | sprint-2, points-1 | done | #39 |
| 34 | IMP-211 · whole task | het-lathiya | Het | sprint-2, points-1 | done | #40 |
| 35 | IMP-212 · whole task | Manasvi1704 | Manasvi | sprint-2, points-3 | done | #41 |
| 36 | IMP-213 · whole task | Assassin-byte | Krrish | sprint-2, points-1 | done | #42 |
| 37 | IMP-214 · whole task | kirtan-S111 | Kirtan | sprint-2, points-3 | done | #43 |
| 38 | IMP-215 · whole task | Junaid-Kureshi | Junaid | sprint-2, points-3 | done | #44 |
| 39 | IMP-216 · whole task | kirtan-S111 | Kirtan | sprint-2, points-1 | done | #45 |
| 40 | IMP-299 · whole task | kirtan-S111 | Kirtan | sprint-2, points-0 | open | #46 |
| 41 | IMP-301 · Gemini adapter: structured output, error mapping | Nidhi9864 | Nidhi | sprint-3, points-5 | done | #47 |
| 42 | IMP-301 · API-style spike (OD-14) and recorded-response tests | manyarana | Manya | sprint-3, points-3 | done | #48 |
| 43 | IMP-302 · whole task | kirtan-S111 | Kirtan | sprint-3, points-2 | done | #49 |
| 44 | IMP-303 · whole task | manyarana | Manya | sprint-3, points-5 | done | #50 |
| 45 | IMP-304 · Candidate retrieval query and hard-constraint filters | Malhar1112-v | Malhar | sprint-3, points-4 | done | #51 |
| 46 | IMP-304 · Scoring and ranking of the shortlist (preference weights) | jeelfefar2141 | Jeel | sprint-3, points-4 | done | #52 |
| 47 | IMP-305 · Full generation pipeline through the active provider | Nidhi9864 | Nidhi | sprint-3, points-4 | done | #53 |
| 48 | IMP-305 · Job progress states, generation router, privacy-notice flag (API-04) | het-lathiya | Het | sprint-3, points-2 | done | #54 |
| 49 | IMP-305 · Privacy notice and live progress on the generate page | Assassin-byte | Krrish | sprint-3, points-2 | done | #55 |
| 50 | IMP-306 · Output validation: io-1 schema and place-ID check | manyarana | Manya | sprint-3, points-3 | done | #56 |
| 51 | IMP-306 · Prompt-injection test cases | Junaid-Kureshi | Junaid | sprint-3, points-2 | done | #57 |
| 52 | IMP-307 · whole task | Junaid-Kureshi | Junaid | sprint-3, points-3 | done | #58 |
| 53 | IMP-308 · Budget engine and costs API (money in minor units) | manalPatel2557 | Manal | sprint-3, points-5 | done | #59 |
| 54 | IMP-308 · Schedule recalculation of times and durations | het-lathiya | Het | sprint-3, points-3 | done | #60 |
| 55 | IMP-309 · Day-wise itinerary view, SourceBadge and AiBadge labels | Manasvi1704 | Manasvi | sprint-3, points-4 | done | #61 |
| 56 | IMP-309 · Itinerary read schema and service fields | het-lathiya | Het | sprint-3, points-1 | done | #62 |
| 57 | IMP-310 · whole task | Junaid-Kureshi | Junaid | sprint-3, points-3 | done | #63 |
| 58 | IMP-399 · whole task | Nidhi9864 | Nidhi | sprint-3, points-2 | open | #64 |
| 59 | IMP-401 · whole task | Nidhi9864 | Nidhi | sprint-4, points-3 | done | #65 |
| 60 | IMP-402 · Rule-based fallback planner | Malhar1112-v | Malhar | sprint-4, points-3 | done | #66 |
| 61 | IMP-402 · Saved sample itineraries (data) | jeelfefar2141 | Jeel | sprint-4, points-2 | open | #67 |
| 62 | IMP-403 · Failure, timeout and quota outcomes end to end | Nidhi9864 | Nidhi | sprint-4, points-2 | done | #68 |
| 63 | IMP-403 · FallbackNotice on the generate page | Assassin-byte | Krrish | sprint-4, points-1 | done | #69 |
| 64 | IMP-404 · Validator rules: overlaps, travel gaps | manalPatel2557 | Manal | sprint-4, points-4 | done | #70 |
| 65 | IMP-404 · Validator rules: missing constraints, invalid references | Junaid-Kureshi | Junaid | sprint-4, points-3 | done | #71 |
| 66 | IMP-405 · WarningsPanel | Manasvi1704 | Manasvi | sprint-4, points-2 | done | #72 |
| 67 | IMP-405 · Persist structured warnings and suggested fixes with the plan | jeelfefar2141 | Jeel | sprint-4, points-2 | done | #73 |
| 68 | IMP-406 · Keep must-visit places and explicit constraints in the pipeline | manyarana | Manya | sprint-4, points-3 | done | #74 |
| 69 | IMP-406 · AI-written text labels on item cards | Assassin-byte | Krrish | sprint-4, points-1 | done | #75 |
| 70 | IMP-407 · whole task | het-lathiya | Het | sprint-4, points-5 | done | #76 |
| 71 | IMP-408 · Remove and retime edit operations | het-lathiya | Het | sprint-4, points-2 | done | #77 |
| 72 | IMP-408 · ItemEditor | Manasvi1704 | Manasvi | sprint-4, points-2 | done | #78 |
| 73 | IMP-409 · Drag-and-drop and keyboard MoveControls (dnd-kit) | Manasvi1704 | Manasvi | sprint-4, points-3 | done | #79 |
| 74 | IMP-409 · Move/reorder edit operation | het-lathiya | Het | sprint-4, points-2 | done | #80 |
| 75 | IMP-410 · Draft trips and latest-itinerary reopening API | manalPatel2557 | Manal | sprint-4, points-2 | done | #81 |
| 76 | IMP-410 · Draft resume in wizard and dashboard | Assassin-byte | Krrish | sprint-4, points-2 | done | #82 |
| 77 | IMP-411 · Transport allowance, stay budget, price source labels API | manalPatel2557 | Manal | sprint-4, points-2 | done | #83 |
| 78 | IMP-411 · BudgetSettingsForm and SourceBadge variants | Assassin-byte | Krrish | sprint-4, points-2 | done | #84 |
| 79 | IMP-412 · whole task | Manasvi1704 | Manasvi | sprint-4, points-3 | done | #85 |
| 80 | IMP-413 · whole task | manyarana | Manya | sprint-4, points-3 | done | #86 |
| 81 | IMP-414 · E2E journey test on staging | Assassin-byte | Krrish | sprint-4, points-3 | open | #87 |
| 82 | IMP-414 · Journey test fixtures, test report | Junaid-Kureshi | Junaid | sprint-4, points-2 | open | #88 |
| 83 | IMP-499 · whole task | kirtan-S111 | Kirtan | sprint-4, points-2 | open | #89 |
| 84 | IMP-501 · Opening-hours and overpacked-day checks | Junaid-Kureshi | Junaid | sprint-5, points-3 | open | #90 |
| 85 | IMP-501 · Budget conflict check | manalPatel2557 | Manal | sprint-5, points-2 | open | #91 |
| 86 | IMP-502 · whole task | Nidhi9864 | Nidhi | sprint-5, points-5 | open | #92 |
| 87 | IMP-503 · Pace presets and grouping nearby places into days | manyarana | Manya | sprint-5, points-6 | open | #93 |
| 88 | IMP-503 · Pace control in the preference form | Manasvi1704 | Manasvi | sprint-5, points-1 | open | #94 |
| 89 | IMP-504 · Add-place edit and stale-edit rejection | het-lathiya | Het | sprint-5, points-3 | open | #95 |
| 90 | IMP-504 · PlacePicker (uses the place search API) | Malhar1112-v | Malhar | sprint-5, points-2 | open | #96 |
| 91 | IMP-505 · Replace edit with ranked alternatives | het-lathiya | Het | sprint-5, points-3 | open | #97 |
| 92 | IMP-505 · AlternativesDialog | Assassin-byte | Krrish | sprint-5, points-2 | open | #98 |
| 93 | IMP-506 · Lock/unlock and locks respected by repair | het-lathiya | Het | sprint-5, points-2 | open | #99 |
| 94 | IMP-506 · Lock toggle on item cards | Assassin-byte | Krrish | sprint-5, points-1 | open | #100 |
| 95 | IMP-507 · Daily and category cost breakdown API | manalPatel2557 | Manal | sprint-5, points-3 | open | #101 |
| 96 | IMP-507 · Costs page and CostBreakdown | Manasvi1704 | Manasvi | sprint-5, points-2 | open | #102 |
| 97 | IMP-508 · whole task | Manasvi1704 | Manasvi | sprint-5, points-5 | open | #103 |
| 98 | IMP-509 · whole task | jeelfefar2141 | Jeel | sprint-5, points-3 | open | #104 |
| 99 | IMP-510 · Edit trip settings and stale-plan flag | manalPatel2557 | Manal | sprint-5, points-1 | open | #105 |
| 100 | IMP-510 · Trip edit page and StalePlanBanner | Assassin-byte | Krrish | sprint-5, points-1 | open | #106 |
| 101 | IMP-511 · whole task | kirtan-S111 | Kirtan | sprint-5, points-5 | open | #107 |
| 102 | IMP-512 · whole task | Junaid-Kureshi | Junaid | sprint-5, points-3 | open | #108 |
| 103 | IMP-513 · whole task | Assassin-byte | Krrish | sprint-5, points-3 | open | #109 |
| 104 | IMP-514 · Evaluation run records | manyarana | Manya | sprint-5, points-2 | open | #110 |
| 105 | IMP-514 · First Gemini baseline report | Nidhi9864 | Nidhi | sprint-5, points-1 | open | #111 |
| 106 | IMP-515 · Ranking components API (API-63) from the ranking domain function | jeelfefar2141 | Jeel | sprint-5, points-2 | cut (IMD-65) | #112 |
| 107 | IMP-515 · "Why this place?" panel | Assassin-byte | Krrish | sprint-5, points-2 | cut (IMD-65) | #113 |
| 108 | IMP-599 · whole task | kirtan-S111 | Kirtan | sprint-5, points-0 | open | #114 |
| 109 | IMP-601 · whole task | het-lathiya | Het | sprint-6, points-2 | open | #115 |
| 110 | IMP-602 · Rename, duplicate, archive, delete trip API; TripActionsMenu wired to the new endpoints | manalPatel2557 | Manal | sprint-6, points-6 | open | #116 |
| 111 | IMP-602 · Dashboard and TripCard | Manasvi1704 | Manasvi | sprint-6, points-2 | open | #117 |
| 112 | IMP-603 · Opening hours and prices for destination 2, with sources | Junaid-Kureshi | Junaid | sprint-6, points-2 | open | #118 |
| 113 | IMP-603 · Curate a share of destination 2 places and verify sources | manyarana | Manya | sprint-6, points-2 | open | #119 |
| 114 | IMP-603 · Load destination 2 into staging and production; run the quality report | kirtan-S111 | Kirtan | sprint-6, points-1 | open | #120 |
| 115 | IMP-604 · Search and filter queries, place detail API, indexes | Malhar1112-v | Malhar | sprint-6, points-4 | open | #121 |
| 116 | IMP-604 · PlaceFilterBar | Manasvi1704 | Manasvi | sprint-6, points-2 | open | #122 |
| 117 | IMP-604 · PlaceDetailDrawer with labelled facts | jeelfefar2141 | Jeel | sprint-6, points-1 | open | #123 |
| 118 | IMP-605 · whole task | jeelfefar2141 | Jeel | sprint-6, points-3 | open | #124 |
| 119 | IMP-606 · Food places data and meal-slot retrieval; meal-slot display on item cards | Malhar1112-v | Malhar | sprint-6, points-3 | open | #125 |
| 120 | IMP-606 · Meal slots in the request builder and fallback planner | manyarana | Manya | sprint-6, points-2 | open | #126 |
| 121 | IMP-607 · Merge regenerated day and whole-itinerary regeneration API | het-lathiya | Het | sprint-6, points-4 | open | #127 |
| 122 | IMP-607 · Regenerate one day around locks (request scope, pipeline) | Nidhi9864 | Nidhi | sprint-6, points-4 | open | #128 |
| 123 | IMP-607 · Regenerate controls in DayColumn | Assassin-byte | Krrish | sprint-6, points-2 | open | #129 |
| 124 | IMP-608 · Budget alerts and contingency buffer | manalPatel2557 | Manal | sprint-6, points-2 | open | #130 |
| 125 | IMP-608 · BudgetAlert component | Assassin-byte | Krrish | sprint-6, points-2 | open | #131 |
| 126 | IMP-609 · Summary page and print layout | Assassin-byte | Krrish | sprint-6, points-2 | open | #132 |
| 127 | IMP-609 · Summary API | het-lathiya | Het | sprint-6, points-1 | open | #133 |
| 128 | IMP-610 · Version snapshots (snap-1): save, list, restore; versions page and VersionList | jeelfefar2141 | Jeel | sprint-6, points-6 | open | #134 |
| 129 | IMP-610 · Restore transaction and retention | Malhar1112-v | Malhar | sprint-6, points-2 | open | #135 |
| 130 | IMP-611 · Run usability session 1 | Junaid-Kureshi | Junaid | sprint-6, points-2 | open | #136 |
| 131 | IMP-611 · Record findings | Assassin-byte | Krrish | sprint-6, points-1 | open | #137 |
| 132 | IMP-612 · Preview and apply endpoints (API-66, API-67) as one edit | het-lathiya | Het | sprint-6, points-3 | cut (IMD-65) | #138 |
| 133 | IMP-612 · Ordering heuristic (nearest neighbour + 2-opt) over the travel-time matrix | Junaid-Kureshi | Junaid | sprint-6, points-3 | cut (IMD-65) | #139 |
| 134 | IMP-612 · Optimise button and before/after preview dialog | Manasvi1704 | Manasvi | sprint-6, points-2 | cut (IMD-65) | #140 |
| 135 | IMP-613 · Packing rules, checklist and assist-log tables, packing endpoints (API-43, API-75) and packing page | kirtan-S111 | Kirtan | sprint-6, points-5 | cut (IMD-65) | #141 |
| 136 | IMP-613 · suggest_packing_items operation and refine endpoint (API-74) | Nidhi9864 | Nidhi | sprint-6, points-2 | cut (IMD-65) | #142 |
| 137 | IMP-613 · Item vocabulary, ps-1 validation and evaluation cases | manyarana | Manya | sprint-6, points-2 | cut (IMD-65) | #143 |
| 138 | IMP-699 · whole task | kirtan-S111 | Kirtan | sprint-6, points-0 | open | #144 |
| 139 | IMP-701 · whole task | Assassin-byte | Krrish | sprint-7, points-3 | open | #145 |
| 140 | IMP-702 · Authorization suite re-run and injection corpus | Junaid-Kureshi | Junaid | sprint-7, points-2 | open | #146 |
| 141 | IMP-702 · Auth and ownership fixes found by the pass | het-lathiya | Het | sprint-7, points-2 | open | #147 |
| 142 | IMP-702 · Security headers and secret-scan review | kirtan-S111 | Kirtan | sprint-7, points-1 | open | #148 |
| 143 | IMP-703 · whole task | Assassin-byte | Krrish | sprint-7, points-3 | open | #149 |
| 144 | IMP-704 · Usability session 2 and top-issue fixes | Manasvi1704 | Manasvi | sprint-7, points-2 | open | #150 |
| 145 | IMP-704 · Session notes and retest | Junaid-Kureshi | Junaid | sprint-7, points-1 | open | #151 |
| 146 | IMP-705 · whole task | Nidhi9864 | Nidhi | sprint-7, points-1 | open | #152 |
| 147 | IMP-706 · whole task | manyarana | Manya | sprint-7, points-3 | open | #153 |
| 148 | IMP-707 · SRS and data model section | Malhar1112-v | Malhar | sprint-7, points-2 | open | #154 |
| 149 | IMP-707 · Architecture and API documentation | manalPatel2557 | Manal | sprint-7, points-1 | open | #155 |
| 150 | IMP-707 · Test plan | Junaid-Kureshi | Junaid | sprint-7, points-1 | open | #156 |
| 151 | IMP-707 · User guide | jeelfefar2141 | Jeel | sprint-7, points-1 | open | #157 |
| 152 | IMP-707 · Deployment guide | kirtan-S111 | Kirtan | sprint-7, points-1 | open | #158 |
| 153 | IMP-708 · extract_trip_request operation (GEMINI, MOCK) | Nidhi9864 | Nidhi | sprint-7, points-2 | cut (IMD-65) | #159 |
| 154 | IMP-708 · trip_intake prompt, ti-1 schema and evaluation cases | manyarana | Manya | sprint-7, points-2 | cut (IMD-65) | #160 |
| 155 | IMP-708 · Intake endpoint (API-64) with TripIn/PreferencesIn validation | manalPatel2557 | Manal | sprint-7, points-2 | cut (IMD-65) | #161 |
| 156 | IMP-708 · Describe-your-trip screen and confirmation step | Manasvi1704 | Manasvi | sprint-7, points-2 | cut (IMD-65) | #162 |
| 157 | IMP-709 · explain_day operation and text checks | Nidhi9864 | Nidhi | sprint-7, points-2 | cut (IMD-65) | #163 |
| 158 | IMP-709 · Explanation storage, endpoint (API-65) and AI-labelled display | het-lathiya | Het | sprint-7, points-2 | cut (IMD-65) | #164 |
| 159 | IMP-709 · day_explanation prompt and evaluation cases | manyarana | Manya | sprint-7, points-1 | cut (IMD-65) | #165 |
| 160 | IMP-710 · Rain flags, swap suggestion (API-68) and swap edit (API-69) | manalPatel2557 | Manal | sprint-7, points-3 | cut (IMD-65) | #166 |
| 161 | IMP-710 · Open-Meteo client and weather cache | Malhar1112-v | Malhar | sprint-7, points-2 | cut (IMD-65) | #167 |
| 162 | IMP-710 · Forecast banner and swap action | Assassin-byte | Krrish | sprint-7, points-2 | cut (IMD-65) | #168 |
| 163 | IMP-711 · Today view | Manasvi1704 | Manasvi | sprint-7, points-2 | cut (IMD-65) | #169 |
| 164 | IMP-711 · Today endpoint (API-70) | het-lathiya | Het | sprint-7, points-1 | cut (IMD-65) | #170 |
| 165 | IMP-712 · Budget-fit search | Junaid-Kureshi | Junaid | sprint-7, points-3 | cut (IMD-65) | #171 |
| 166 | IMP-712 · Budget-fit endpoint (API-71) and apply flow | jeelfefar2141 | Jeel | sprint-7, points-2 | cut (IMD-65) | #172 |
| 167 | IMP-712 · Budget-fit panel | Assassin-byte | Krrish | sprint-7, points-2 | cut (IMD-65) | #173 |
| 168 | IMP-713 · MediaWiki client, attribution and context cache | Malhar1112-v | Malhar | sprint-7, points-3 | cut (IMD-65) | #174 |
| 169 | IMP-713 · Context endpoints (API-72, API-73) and ContextCard in the drawer | jeelfefar2141 | Jeel | sprint-7, points-2 | cut (IMD-65) | #175 |
| 170 | IMP-713 · Refresh job schedule, User-Agent and call budget | kirtan-S111 | Kirtan | sprint-7, points-1 | cut (IMD-65) | #176 |
| 171 | IMP-799 · whole task | kirtan-S111 | Kirtan | sprint-7, points-2 | open | #177 |
| 172 | IMP-801 · Production deployment, smoke tests, RC tag | kirtan-S111 | Kirtan | sprint-8, points-4 | open | #178 |
| 173 | IMP-801 · Demo script and backup video | Nidhi9864 | Nidhi | sprint-8, points-1 | open | #179 |
| 174 | IMP-802 · Triage rehearsal defects and add regression tests | Junaid-Kureshi | Junaid | sprint-8, points-2 | open | #180 |
| 175 | IMP-802 · Deployment and configuration fixes | kirtan-S111 | Kirtan | sprint-8, points-1 | open | #181 |
| 176 | IMP-802 · AI pipeline defect fixes | Nidhi9864 | Nidhi | sprint-8, points-1 | open | #182 |
| 177 | IMP-802 · Frontend defect fixes | Manasvi1704 | Manasvi | sprint-8, points-1 | open | #183 |
| 178 | IMP-803 · Pre-demo checklist: database reset and fallback drill | Malhar1112-v | Malhar | sprint-8, points-1 | open | #184 |
| 179 | IMP-803 · Pre-demo checklist: data, accounts, sample itineraries | jeelfefar2141 | Jeel | sprint-8, points-1 | open | #185 |
| 180 | IMP-804 · Final report: data and architecture chapters | Malhar1112-v | Malhar | sprint-8, points-1 | open | #186 |
| 181 | IMP-804 · Presentation slides | jeelfefar2141 | Jeel | sprint-8, points-1 | open | #187 |
| 182 | IMP-804 · Final report: AI chapter | manyarana | Manya | sprint-8, points-1 | open | #188 |
| 183 | IMP-899 · whole task | kirtan-S111 | Kirtan | sprint-8, points-1 | open | #189 |
| 184 | IMP-217 · whole task | kirtan-S111 | Kirtan | sprint-2, points-4 | done | #212 |
| 185 | IMP-218 · AWS deploy workflows and release task | Junaid-Kureshi | Junaid | sprint-2, points-2 | done | #213 |
| 186 | IMP-218 · Web production image | Manasvi1704 | Manasvi | sprint-2, points-2 | done | #214 |
| 187 | IMP-219 · whole task | het-lathiya | Het | sprint-2, points-2 | done | #215 |
| 188 | IMP-311 · whole task | Malhar1112-v | Malhar | sprint-2, points-3 | done | #216 |
| 189 | IMP-312 · whole task | Nidhi9864 | Nidhi | sprint-3, points-3 | done | #217 |
| 190 | IMP-313 · whole task | manalPatel2557 | Manal | sprint-3, points-3 | done | #218 |
| 191 | IMP-314 · Destination 1 guide documents | Assassin-byte | Krrish | sprint-3, points-2 | done | #219 |
| 192 | IMP-314 · Guide source review and quality report | Malhar1112-v | Malhar | sprint-3, points-1 | done | #220 |
| 193 | IMP-315 · whole task | jeelfefar2141 | Jeel | sprint-3, points-3 | done | #221 |
| 194 | IMP-316 · Grounded generation | manyarana | Manya | sprint-3, points-3 | done | #222 |
| 195 | IMP-316 · Saved sources in API-24 | het-lathiya | Het | sprint-3, points-1 | done | #223 |
| 196 | IMP-317 · whole task | Manasvi1704 | Manasvi | sprint-3, points-2 | done | #224 |
| 197 | IMP-318 · whole task | Junaid-Kureshi | Junaid | sprint-4, points-2 | open | #225 |
