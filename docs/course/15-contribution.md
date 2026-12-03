<p class="course">IT314 Software Engineering — Course Project</p>

# Contribution Document

<p class="group">Group 12</p>

| | |
| --- | --- |
| Project | AI Travel Planner (TripBook) |
| University | Dhirubhai Ambani University, Autumn 2026-27 |
| Instructor | Prof. Saurabh Tiwari |
| Group leader | Nidhi Chauhan |
| Date | 3 December 2026 |
| Repository | <https://github.com/het-lathiya/Group12> |
| Live application | <https://gr-7fc38db4bd524b78b0bb8503a8931e01.ecs.ap-south-1.on.aws> |
| Demo video | Submitted in the form |

## 1. Team members

| S.No. | Name | Student ID | GitHub username | Role |
| --- | --- | --- | --- | --- |
| 1 | Nidhi Chauhan (group leader) | 202401128 | Nidhi9864 | AI Engineer (Provider Layer and Generation Pipeline) |
| 2 | Chaudhari Kirtan Sandipbhai | 202401095 | kirtan-S111 | DevOps Engineer and Integration Lead |
| 3 | Manal Patel | 202401112 | manalPatel2557 | Backend Engineer (Core API and Budget) |
| 4 | Het Lathiya | 202401104 | het-lathiya | Backend Engineer (Auth, Generation Jobs and Itinerary Editing) |
| 5 | Mohammad Junaid Kureshi | 202401102 | Junaid-Kureshi | Backend and QA Engineer (Routing, Validation and Security Testing) |
| 6 | Malhar Mer | 202401118 | Malhar1112-v | Database Engineer (Migrations, Places Data and Fallback Planner) |
| 7 | Jeel Fefar | 202401075 | jeelfefar2141 | Database and Data Engineer (ORM, Places API and Ranking) |
| 8 | Manya Rana | 202401115 | manyarana | AI/ML Engineer (Prompt Engineering, Validation and Evaluation) |
| 9 | Manasvi Rathore | 202301108 | Manasvi1704 | Frontend Engineer (Web App Lead) |
| 10 | Krrish Kamani | 202401101 | Assassin-byte | Frontend and QA Engineer (Accessibility and End-to-End Testing) |

## 2. Project overview

TripBook is a web application for planning trips. A signed-in traveller enters a destination, dates, budget, pace and interests, and receives a day-wise itinerary with times, travel gaps and costs. The Gemini model chooses places from a shortlist prepared by the backend. The backend then checks every place, recalculates every time and price in code, and labels each estimate. Place facts and destination guides are searched with pgvector and shown as sources. When the model fails, a rule-based method builds a labelled plan. The traveller can reorder, retime, remove, add and lock stops, view a cost breakdown and a map, and plan for any city using OpenStreetMap data.

The team worked in eight one-week sprints. Each task in the task register was assigned to a named member. Work was done on task branches and reached the main branch only through pull requests. Each pull request named a reviewer from the team and had to pass the automated checks before it was merged. Every pull request ran automated checks in GitHub Actions: linting, type checks, unit tests, API tests with a real PostgreSQL database, authorization tests, end-to-end browser tests and a secret scan. A sprint review at the end of each week recorded the results. The application is deployed on Amazon Web Services (ECS, RDS PostgreSQL and ECR in the Mumbai region), first to a staging environment and then to production.

## 3. Individual contributions

The commit counts below are taken from `git shortlog -sne` on the main branch at commit `bda83b7` (3 December 2026). The pull request counts give the number of merged pull requests that contain at least one commit authored by the member. Most pull requests were opened from the repository owner's or the group leader's account, so the account that opened a pull request does not show who wrote its commits.

### 3.1 Nidhi Chauhan (group leader)

**Role:** AI Engineer (Provider Layer and Generation Pipeline); group leader.

- **Features and modules:** the model provider interface and the shared AI data schemas; the provider factory that selects a provider from configuration; the Gemini adapter with structured output, error mapping, retries with backoff and a circuit breaker; the embedding operation used by retrieval; the full itinerary generation pipeline; failure, timeout and quota handling from end to end; repair of invalid model output with at most one extra model call; regeneration of one day around locked items.
- **Documents:** requirements document, first Gemini baseline report, final evaluation and cost report, demo script, README and this contribution document.
- **Tests:** unit and contract tests for the provider layer and the generation pipeline; recorded-response tests for the Gemini adapter.
- **Coordination:** planned the weekly work, opened pull requests for the group and followed the sprint reviews.

GitHub evidence: Commits on main: 90 · Merged pull requests with their commits: 47

### 3.2 Chaudhari Kirtan Sandipbhai

**Role:** DevOps Engineer and Integration Lead.

- **Features and modules:** repository structure, toolchain versions and the Makefile; the continuous integration workflow (lint, types, import rules, tests, secret scan and dependency audit); the readiness route and structured request logging; export of the OpenAPI contract and the typed web client; rate limits and daily generation caps; provider health in the readiness check.
- **Deployment:** AWS staging set-up (RDS PostgreSQL, ECR, SSM Parameter Store and ECS Express Mode); production deployment with release tags and smoke tests; security headers and secret-scan review.
- **Documents and tests:** deployment guide; walking-skeleton end-to-end test; the code coverage workflow and the submission package script.
- **Coordination:** kept the main branch green and led the sprint reviews of sprints 1, 2, 4, 5, 6 and 7.

GitHub evidence: Commits on main: 91 · Merged pull requests with their commits: 39

### 3.3 Manal Patel

**Role:** Backend Engineer (Core API and Budget).

- **Features and modules:** the backend application skeleton with typed settings; the trips API (create, list and read with validation); the preferences and must-visit places API; budget calculation and the cost API, with money stored in minor units; the daily and category cost breakdown; transport allowance, stay budget and price source labels; budget conflict checks, budget alerts and a contingency buffer.
- **More features:** rename, duplicate, archive and delete for trips; editing trip settings with a stale-plan flag; reopening unfinished trips and the latest saved itinerary; validator rules for overlapping stops and travel gaps; ingestion and indexing of place and guide documents for retrieval.
- **Documents:** architecture and API documentation; object design document and design diagrams for the course.
- **Tests:** unit tests for the budget and validation rules; API tests for the trip and cost routes.

GitHub evidence: Commits on main: 47 · Merged pull requests with their commits: 21

### 3.4 Het Lathiya

**Role:** Backend Engineer (Auth, Generation Jobs and Itinerary Editing).

- **Features and modules:** verification of sign-in tokens and the current-user dependency; Supabase Auth with the AWS database; the generation job API with progress states; the itinerary read API; recalculation of times and durations after each change; saving validated sources on itinerary items.
- **Itinerary editing:** one transaction per edit that recalculates and revalidates the plan; remove, retime, move and reorder stops; add a chosen place and reject stale edits; replace a stop with a ranked alternative; lock and unlock stops; whole-itinerary regeneration; the profile API and the trip summary API.
- **Documents:** course document index and the system design document; API test configuration.
- **Tests:** API and authorization tests for every editing route; fixes found during the security pass. As repository owner, Het Lathiya also opened most of the group's pull requests.

GitHub evidence: Commits on main: 72 · Merged pull requests with their commits: 39

### 3.5 Mohammad Junaid Kureshi

**Role:** Backend and QA Engineer (Routing, Validation and Security Testing).

- **Features and modules:** the distance-based travel-time estimate; the OpenRouteService client with a route cache and a fallback; validator rules for missing constraints and invalid references; opening-hours and overpacked-day checks; the AWS deploy workflows, the release task and the deployed smoke checks.
- **Testing:** the two-user authorization suite for every owned route; injection test cases for model input; the provider contract test suite; the evaluation dataset of 15 trips; retrieval evaluation (recall, hit rate and citation validity); journey test fixtures.
- **Documents:** test plan; unit testing and system testing documents for the course; sprint review records for sprints 7 and 8.

GitHub evidence: Commits on main: 44 · Merged pull requests with their commits: 30

### 3.6 Malhar Mer

**Role:** Database Engineer (Migrations, Places Data and Fallback Planner).

- **Features and modules:** local environments (Supabase stack and test database); SQL migrations with constraints and indexes; the pgvector store with corpus, chunk and citation tables; the place import pipeline with provenance and a quality gate; opening hours and prices with sources for the first destination; candidate retrieval with hard-constraint filters.
- **More features:** the rule-based fallback itinerary method; search and filter queries and the place detail API; food places and meal slots; restoring a saved itinerary version; the place picker used when adding a stop; the seed-data plan and the choice of demo destinations.
- **Documents:** data model section of the software requirements specification; final report chapters on data and architecture; sprint 1 to 4 course documents; the list of features not implemented; the pre-demo checklist.

GitHub evidence: Commits on main: 56 · Merged pull requests with their commits: 26

### 3.7 Jeel Fefar

**Role:** Database and Data Engineer (ORM, Places API and Ranking).

- **Features and modules:** ORM models, the schema-drift test and the test database fixture; the sample test destination and the seed command; the generation record repository; the places repository, the destinations and categories API and place search; scoring and ranking of the place shortlist; hybrid retrieval with semantic place scores and guide passages.
- **More features:** browsing places with source labels; the place detail panel; saved places (wishlist); itinerary version snapshots and the versions page; saving warnings and suggested fixes with the plan; saved sample itineraries; curation of the first destination.
- **Documents:** user guide; sprint 5 to 8 course documents; rendered design diagrams; the slide builder and the presentation slides; the pre-demo checklist.

GitHub evidence: Commits on main: 57 · Merged pull requests with their commits: 32

### 3.8 Manya Rana

**Role:** AI/ML Engineer (Prompt Engineering, Validation and Evaluation).

- **Features and modules:** the versioned registry of model instruction templates; the mock provider with scenario-based failure injection; the normalized generation request with content and size control; validation of model output against the schema and the place shortlist; grounded generation with passages in the request and a citation check; keeping must-visit places and explicit constraints in the plan; pace presets and grouping of nearby places into days; meal slots in the request and the fallback method.
- **Evaluation:** the command-line evaluation harness and evaluation run records; recorded-response tests for the Gemini adapter.
- **Documents:** Stage 2 readiness package; final report chapter on the AI design; mutation testing document; content of the presentation slides.

GitHub evidence: Commits on main: 52 · Merged pull requests with their commits: 35

### 3.9 Manasvi Rathore

**Role:** Frontend Engineer (Web App Lead).

- **Features and modules:** the web application skeleton (Next.js, Tailwind CSS, shadcn/ui and a responsive layout); the trip wizard and preference form with a pace control; the day-wise itinerary view with source and AI labels; sources on itinerary items; the warnings panel; the item editor; drag-and-drop and keyboard move controls; loading, empty and error states on every screen.
- **More features:** the costs page and cost breakdown; the map with numbered markers and a list fallback; the dashboard and trip cards; the place filter bar; the production web container image; screens of the final TripBook web application.
- **Documents and tests:** UI and UX design document for the course; component tests for the screens listed above.

GitHub evidence: Commits on main: 68 · Merged pull requests with their commits: 35

### 3.10 Krrish Kamani

**Role:** Frontend and QA Engineer (Accessibility and End-to-End Testing).

- **Features and modules:** sign-up, sign-in and sign-out with Supabase Auth and the route guard; the generate page with live progress, the privacy notice and the fallback notice; labels on AI-written notes; resuming unfinished trips; the budget settings form and source badges; the alternatives dialog; the lock toggle; the trip edit page with the stale-plan banner; regenerate controls; the budget alert; the summary page and print layout.
- **Testing:** keyboard and screen-reader support; the end-to-end journey test on staging; the end-to-end regression suite for the primary scenarios; automated accessibility checks.
- **Documents:** destination guide documents with sources for the first destination; GUI testing and non-functional testing documents for the course.

GitHub evidence: Commits on main: 77 · Merged pull requests with their commits: 38

## 4. Summary

| Name | Main contribution | Commits on main | Merged PRs |
| --- | --- | --- | --- |
| Nidhi Chauhan | Model provider layer, Gemini adapter and generation pipeline | 90 | 47 |
| Chaudhari Kirtan Sandipbhai | CI, AWS deployment, rate limits and integration | 91 | 39 |
| Manal Patel | Core trip API, budget calculation and cost API | 47 | 21 |
| Het Lathiya | Sign-in verification, generation jobs and itinerary editing API | 72 | 39 |
| Mohammad Junaid Kureshi | Routing, validation rules and security testing | 44 | 30 |
| Malhar Mer | Migrations, place import and the rule-based fallback method | 56 | 26 |
| Jeel Fefar | ORM, places API, ranking and hybrid retrieval | 57 | 32 |
| Manya Rana | Model instruction templates, output validation and evaluation | 52 | 35 |
| Manasvi Rathore | Web application screens, itinerary view and map | 68 | 35 |
| Krrish Kamani | Sign-in screens, accessibility and end-to-end tests | 77 | 38 |
| **Total** | | **654** | **143 (unique)** |

## 5. Distribution of marks

The group will agree the distribution of marks and fill in the table below before submission.

| Name | Share of marks (%) |
| --- | --- |
| Nidhi Chauhan | |
| Chaudhari Kirtan Sandipbhai | |
| Manal Patel | |
| Het Lathiya | |
| Mohammad Junaid Kureshi | |
| Malhar Mer | |
| Jeel Fefar | |
| Manya Rana | |
| Manasvi Rathore | |
| Krrish Kamani | |

## 6. Declaration

We, the members of Group 12, confirm that the contributions described in this document are accurate and that every member has agreed to it.

| Name | Student ID | Signature | Date |
| --- | --- | --- | --- |
| Nidhi Chauhan (group leader) | 202401128 | | |
| Chaudhari Kirtan Sandipbhai | 202401095 | | |
| Manal Patel | 202401112 | | |
| Het Lathiya | 202401104 | | |
| Mohammad Junaid Kureshi | 202401102 | | |
| Malhar Mer | 202401118 | | |
| Jeel Fefar | 202401075 | | |
| Manya Rana | 202401115 | | |
| Manasvi Rathore | 202301108 | | |
| Krrish Kamani | 202401101 | | |
