# Playwright RIB framework workflow guide

This guide is for QA engineers, developers, and reviewers using the Playwright Retail Internet Banking (RIB) framework for the first time. It explains how an IDE coding agent turns a functional specification into reviewed tests, where each kind of file belongs, and how to run or repair an existing case. Feature-specific pages, locators, and tests are described by their role rather than listed individually.

## Contents

1. [Get started](#1-get-started)
2. [Find the right file](#2-find-the-right-file)
3. [Follow the agent workflow](#3-follow-the-agent-workflow)
4. [Read the files generated during a run](#4-read-the-files-generated-during-a-run)
5. [Understand and run a test](#5-understand-and-run-a-test)
6. [Diagnose failures and manage changes](#6-diagnose-failures-and-manage-changes)
7. [Find the implemented banking flows](#7-find-the-implemented-banking-flows)

## 1. Get started

1. Use Node.js 24 and npm. From the repository root, install the locked dependencies and Chromium.

   ```bash
   npm ci
   npx --no-install playwright install chromium
   ```

2. Copy [`.env.example`](../.env.example) to `.env`. For the supplied Bandhan suites, use `TEST_ENV=uat`, `BANK=bandhan`, and `LOCALE=en-in`. Set `BASE_URL` to the approved user acceptance testing (UAT) portal, or remove the template placeholder to use the approved URL already configured for that environment and bank. Set `API_BASE_URL` only when a verified browser request wait needs it. The runtime defaults without environment settings are `dev/demo/en-in`. Use the same context for listing and execution.
3. Open [AGENTS.md](../AGENTS.md) in the IDE coding workspace. For new coverage, add the functional specification document (FSD) or product requirements document (PRD) under [`docs/fsd/`](fsd/) and tell the agent which feature or outcomes to cover. Work on a feature branch for automation changes. The user owns commits and pushes.
4. Arrange approved sandbox data and OTP access with the test account owner. Add sensitive fixture values as `enc:v1:` strings using local encryption. Keep `TEST_DATA_ENCRYPTION_KEY` in the ignored `.env` or a CI secret store. For cases that intentionally reuse a login, point `AUTH_STATE` to owner-provisioned `auth/<env>/<bank>/<locale>/<role>.json`. Confirm the session is usable through the authorized UI. Leave `AUTH_STATE` unset for login, MFA, and fresh-session tests.

The framework separates authoring and execution. The agent uses the specifications, skills, and evidence to maintain test source files. Playwright runs those tests independently using the selected environment, bank, locale, and project.

## 2. Find the right file

### Repository infrastructure

| Path | Purpose |
| --- | --- |
| [README.md](../README.md) | Setup and command quick reference. |
| [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md), [Copilot instructions](../.github/copilot-instructions.md) | `AGENTS.md` is the agent entry point. The other two direct their respective IDE agents to the same instructions. |
| [`.agents/skills/`](../.agents/skills/) | Stage-specific agent instructions. Some skills have `references/` with examples, templates, browser commands, or banking rules. |
| [`.env.example`](../.env.example), `.env`, [`.gitignore`](../.gitignore) | Setup template, local runtime settings, and Git exclusions for generated and sensitive files. |
| [package.json](../package.json), [package-lock.json](../package-lock.json) | npm commands and dependencies, with the resolved versions used by `npm ci`. |
| [playwright.config.ts](../playwright.config.ts) | Loads environment settings, configures BDD discovery and fixture entry, and sets Playwright projects, lifecycle, timeouts, and report options. |
| [tsconfig.json](../tsconfig.json), [eslint.config.mjs](../eslint.config.mjs) | TypeScript settings and lint rules, including checks for assertions in page or step files and fixed waits. |
| [`.github/workflows/uat-tests.yml`](../.github/workflows/uat-tests.yml) | Manually selected UAT execution. See [GitHub Actions setup](github-actions.md). |
| [`scripts/agent/inventory.ts`](../scripts/agent/inventory.ts) | Lists existing bindings, page methods, and key paths so the agent can reuse them. The `pending` view lists placeholder paths. |
| [`scripts/secrets.ts`](../scripts/secrets.ts), [`src/core/crypto.ts`](../src/core/crypto.ts) | Local key generation, hidden-input encryption, and data checks, backed by the `enc:v1:` encryption and runtime decryption helpers. Agents must never run `secret:decrypt` or print decrypted values. |

### Test source and reusable layers

| Path | Purpose |
| --- | --- |
| `tests/features/<area>/*.feature` | Gherkin scenarios with business intent and approved outcomes. Scenario and outline titles start with the exact case ID followed by ` - `. Tags describe grouping or execution needs. |
| `tests/steps/<area>.steps.ts` | Bind `Given`, `When`, and `Then` text to fixture methods. Steps resolve data keys and delegate actions and checks to their owning layers. |
| [`src/fixtures/index.ts`](../src/fixtures/index.ts) | Defines the custom `test` instance, exports `Given`/`When`/`Then`, and lazily supplies data, labels, page objects, components, and verifications. Playwright BDD discovery includes this file. |
| `src/pages/`, [`src/pages/BasePage.ts`](../src/pages/BasePage.ts), `src/components/` | Page objects perform UI actions. `BasePage` resolves JSON selector keys and rejects missing or pending selectors. Components hold shared behavior such as OTP entry. |
| `src/verifications/` | Holds read-only Playwright assertions that automatically wait for the expected UI state. |
| `src/locators/<area>.json`, `src/labels/<bank>/<locale>.json` | Stores CSS selectors separately from accessible names and expected UI copy. Page objects also build semantic locators such as `getByRole` with verified label keys. |
| `src/data/<env>/<bank>/common.json`, `src/data/<env>/<bank>/<locale>.json` | Supplies bank- and environment-specific test data with optional locale overrides. Store related values as nested objects and reference them by dot path from the test. |
| `src/config/environments/<env>.json`, `src/config/banks/<bank>.json` | Environment files map bank IDs to portal URLs and optional API URLs. Bank settings hold explicit `securityChange` and `fundsMovement` switches and a place for approved policies. |
| [`src/core/runtime.ts`](../src/core/runtime.ts) | Normalizes environment, bank, and locale settings, loads URLs, merges data and labels, and checks permission switches when a page action invokes the mutation guard. |
| [`src/core/data-key.ts`](../src/core/data-key.ts), [`src/core/label-key.ts`](../src/core/label-key.ts) | Resolves and validates consumed keys. A selected data object with any `__REQUIRED__` child is pending. The data fixture keeps values encrypted until `getByKey` resolves the selected value. The bank's `en-in` label file is the fallback for other locales. Exact translation tests require approved copy in the selected locale. |
| [`src/core/ApiInterceptor.ts`](../src/core/ApiInterceptor.ts), [`src/core/tpl.ts`](../src/core/tpl.ts), [`src/utils/utils.ts`](../src/utils/utils.ts) | Shared response-wait helper, placeholder substitution for selector or path templates, and exact INR-to-paise conversion. |
| `src/network/<area>.apis.json`, `src/api/`, `tests/api/` | Optional extension points for verified browser request definitions, test setup clients, and API specs. This checkout has no populated network registry or standalone API test project. |

### Which instructions the agent reads

Start with the planner and open the instructions for the current stage. The table is a navigation index. The individual skill files own the detailed rules.

| Skill | Used for |
| --- | --- |
| [planner-workflow](../.agents/skills/planner-workflow/SKILL.md) | Chooses the entry stage, manages human checkpoints and run state, and defines completion. |
| [framework-knowledge](../.agents/skills/framework-knowledge/SKILL.md) | Explains layer ownership, runtime configuration, and commands. Its [banking rules](../.agents/skills/framework-knowledge/references/banking-rules.md) govern authorization, evidence and reconciliation. |
| [test-case-generator](../.agents/skills/test-case-generator/SKILL.md) | Turns source requirements into a requirement register, test cases, and a traceability matrix. Its templates define the document formats. |
| [data-generator](../.agents/skills/data-generator/SKILL.md) | Reuses or adds data paths and label keys, records provenance, and requests missing input from its owner. |
| [gherkin-bdd](../.agents/skills/gherkin-bdd/SKILL.md), [coding-standards](../.agents/skills/coding-standards/SKILL.md) | Maps approved outcomes to Gherkin and bindings and defines repository code, naming, and reuse conventions. |
| [locator-strategy](../.agents/skills/locator-strategy/SKILL.md), [playwright-cli](../.agents/skills/playwright-cli/SKILL.md) | Finds and verifies elements in a named browser session. Locator strategy owns the selection rules. CLI instructions govern browser commands and evidence handling. |
| [page-verification](../.agents/skills/page-verification/SKILL.md) | Implements page actions, verification methods, components, fixture wiring, and optional API waits. |
| [failure-analysis](../.agents/skills/failure-analysis/SKILL.md), [self-healing](../.agents/skills/self-healing/SKILL.md) | Reproduces and classifies failures. Self-healing handles confirmed changes to how an existing element is located. |

## 3. Follow the agent workflow

The starting document is a **functional specification document (FSD)** or product requirements document (PRD) supplied by a person under [`docs/fsd/`](fsd/). It defines the expected banking behavior. The agent does not decide what the site should do.

Step 1 exists because an FSD paragraph can contain several separate outcomes. The agent records each checkable outcome with an ID and a reference back to the FSD, so reviewers can see its source and whether it is in scope. This requirements register is an index of the FSD, not a new source of requirements. Step 2 turns selected requirements into **test cases**: written plans with starting conditions, actions, and expected results. Only after a person approves those cases does implementation begin.

```mermaid
flowchart TD
    FSD["Input: supplied FSD or PRD in docs/fsd/"] --> I["0. Intake: confirm the source, version, and scope"]
    I --> R["1. Extract requirements with FSD references"]
    R --> C["2. Design test cases and map them to requirements"]
    C --> A{"CP1: Does a person approve the cases?"}
    A -->|Changes requested| C
    A -->|Approved| D["3. Prepare approved data keys and UI labels"]
    D --> B{"CP2: Are inputs ready for each selected case?"}
    B -->|Missing inputs| W["Record what is missing; hold affected cases"]
    W --> B
    B -->|Ready cases| S["4. Write feature scenarios and map their steps"]
    S --> M["5. Implement missing steps, page actions, and checks"]
    M --> V["6. List, run, and inspect selected tests"]
    V --> Q{"Does a result need investigation?"}
    Q -->|Yes| X["7. Diagnose, repair, or report the failure"]
    X -->|Repaired| V
    X -->|Unresolved| O["8. Report coverage, results, and blockers"]
    Q -->|No| O
```

**CP1** is the human review of case IDs and expected outcomes. **CP2** checks whether the selected cases have their data, expected wording, verified page locations, and any required login session. A missing input holds only the affected cases. A design-only request ends after the cases and their requirement links are prepared for review.

| Stage | What actually happens in this framework | Output |
| --- | --- | --- |
| 0. Intake | Identify the supplied FSD or PRD, its version, the requested scope, the working branch, and the bank/test environment. Open or resume a local run record when implementing cases. | `docs/agent-runs/<slug>/STATE.md` for implementation work |
| 1. Requirements | Read the FSD. Split statements containing multiple outcomes into individually traceable requirements; record each source section, type, and whether it can be tested. Mark unknowns rather than inventing them. A compliance case also needs its applicable control and approved interpretation. | `docs/requirements/<slug>.requirements.md` |
| 2. Test cases | Use the selected requirements to plan checks with preconditions, needed data, user actions, and each expected result. Record requirements that are outside scope or cannot yet be covered. | `docs/test-cases/<slug>.test-cases.md` and `<slug>.traceability.md` |
| CP1. Human review | A person approves the exact case IDs and expected outcomes for this FSD version, or requests changes. Coding waits for that approval. | Approved case designs, or amendments to step 2 |
| 3. Data and labels | Search existing data and on-screen text keys. Add only the keys needed by approved cases, using supplied values; record missing values without guessing. | `src/data/`, `src/labels/`, and `data-requests.md` |
| CP2. Input readiness | Confirm each selected case has its required data, labels, usable login state if needed, and verified page locations. Inspect the page to resolve missing locations; ask the owners for other missing inputs together. Continue with ready cases. | Ready and blocked cases recorded in `STATE.md` or `data-requests.md` |
| 4. Scenarios and step map | Write one readable scenario or outline per approved case in a `.feature` file. Reuse existing step wording and map every expected outcome to a check; identify any missing code. | `tests/features/` and `step-map.md` |
| 5. Implementation | Add any missing step definitions, page actions, verification methods, locators, and fixture connections in their owning modules, using verified page locations. Generate BDD tests and run code checks. | `tests/steps/`, relevant `src/` files, and locator evidence |
| 6. Verification | List the selected IDs and their example/project counts, then run those cases with the same settings. Inspect the execution results and HTML/Excel reports. Listing alone does not prove a case passed. | Per-case results from `npm run test:list`, `npm test`, and the reports |
| 7. Failure handling | Reproduce and classify a failure. Repair test code or a changed locator when evidence supports it, then rerun. Record an application defect without changing the approved expected result. | Failure, healing, or defect records under `docs/agent-runs/<slug>/` |
| 8. Final report | Connect each requirement to its case, scenario, and actual run result. State which cases are verified, failed, or blocked, plus remaining inputs and suggested commits. | Updated `STATE.md` and a reviewable summary |

For a concrete example, the [Login FSD](fsd/Bandhan_Bank_Login_FSD.md) states the terms-acceptance rule as `FR-LOG-005`. The [requirements register](requirements/bandhan-login.requirements.md) separates its outcomes, including `FR-LOG-005.1`. That outcome is covered by approved case `RIB_LOG_002` in the [test cases](test-cases/bandhan-login.test-cases.md) and [traceability record](test-cases/bandhan-login.traceability.md). In its [feature scenario](../tests/features/login/Login.feature), the [step definitions](../tests/steps/login.steps.ts) call [LoginPage](../src/pages/LoginPage.ts) to submit the form and [LoginVerifications](../src/verifications/LoginVerifications.ts) to check the error. The test run then records its result in the Playwright reports.

### Choose the right starting point

| Your situation | Start here |
| --- | --- |
| You have a new specification. | Start at step 0. Plan the cases and get them reviewed at CP1 before building tests. |
| The cases were already approved. | Confirm their version and scope, then start at step 3 to prepare the inputs. |
| Work stopped partway through. | Check the source version, test environment, and open questions, then continue from the stage saved in `STATE.md`. |
| An existing test failed. | Start at step 6 with its approved expected result, then investigate at step 7. |

If the specification changes, revisit the affected requirements, keep existing IDs, and mark removed items as deprecated in the design records. A changed expected result returns to CP1; a changed test environment returns to CP2.

## 4. Read the files generated during a run

`<slug>` identifies the feature or workstream, for example `bandhan-unlock-access`. The human-supplied FSD is the source. The agent maintains the design and implementation artifacts below. Commands and browser tools produce execution artifacts separately.

### Agent-authored artifacts

| File or file group | When it is created or updated and why |
| --- | --- |
| `docs/requirements/<slug>.requirements.md` | At requirements analysis. Records each requirement's ID, source section, type, and testability. |
| `docs/test-cases/<slug>.test-cases.md` | At design and amendment. Contains case IDs, titles, preconditions, data requirements, actions, and expected outcomes for review. |
| `docs/test-cases/<slug>.traceability.md` | At design and verification. Maps requirements to cases, disposition of uncovered outcomes, and execution status. |
| `docs/agent-runs/<slug>/STATE.md` | At implementation intake and after each stage or repair. Lets another session resume with the correct revision, approvals, selected IDs, context, blockers, commands, and results. |
| `docs/agent-runs/<slug>/data-requests.md` | At preparation. Lists required keys and attributes, affected cases, source or owner, and readiness. May also record data isolation, cleanup, or reconciliation requirements. |
| `docs/agent-runs/<slug>/step-map.md` | When mapping scenarios. Shows each distinct step, its binding and owning method, and whether it is reused or requires implementation. Helps reviewers locate the assertion for each outcome. |
| `docs/agent-runs/<slug>/locator-log.md` | When discovering locators. Records the expression, page state, container or frame, match count, and evidence. |
| `docs/agent-runs/<slug>/dev-requests.md` | When development input is required, for example a stable `data-testid` for a control. |
| `docs/agent-runs/<slug>/failures/<case-id>.md` | When analyzing a failure. Captures the reproduction, failing step, classification, sanitized evidence, repair or escalation, and rerun result. |
| `docs/agent-runs/<slug>/healing-log.md` | When repairing a locator. Records old and new addressing, the evidence that the element is the same, and the scoped rerun result. |
| `docs/agent-runs/<slug>/defects.md` | When the application may contradict an approved expectation. Captures reproduction steps, expected and observed behavior, and evidence for triage. |
| `docs/snapshots/<bank>/<locale>/<page>/<state>.yml` | After locator discovery when evidence needs to be retained locally. A sanitized reference snapshot records the verified UI state for future comparison. |
| Feature, binding, fixture, page, verification, locator, label, and data files from Section 2 | During implementation. The agent creates or updates only the source files needed by the approved cases and reuses existing modules wherever suitable. |

Requirements, test-case designs, and implementation changes are reviewable source files. `docs/agent-runs/` and `docs/snapshots/` are Git-ignored local records. Create evidence files when their triggering work occurs. A design-only task produces the design deliverables, and a passing run needs no defect record.

### Tool-generated and owner-provisioned files

| Path | Producer and use |
| --- | --- |
| `.features-gen/` | `bddgen` compiles Gherkin into Playwright specs. Re-run generation after source changes and edit the `.feature` or binding source when a generated test needs correction. |
| `test-results/` | Playwright writes per-run diagnostics such as failure context and enabled media. A later run can replace these files, so retain sanitized findings in the run record. |
| `playwright-report/` | Playwright writes the HTML report. `npm run report` opens it for inspecting steps and outcomes. |
| `test-results/reports/playwright-results.xlsx` | The custom Playwright reporter writes a developer-focused workbook on every run. It contains Summary and Environment plus test results. Configure `combineFeatureSheets` in the Excel reporter options in `playwright.config.ts`: `false` (default) creates one sheet per discovered `.feature` file; `true` puts all scenarios in a `Results` sheet with a Feature column. Each result row represents one logical test. Scenario Outline examples appear as separate rows under the same scenario with `Example #n` in the Example column. Open this file directly in Excel or another XLSX-compatible application. |
| `.playwright-cli/`, `.playwright-cli/heal/` | Local browser scratch output and fresh snapshots for locator comparisons. Keep the original discovery snapshot when healing a locator. |
| `auth/`, `.env`, `downloads/`, `node_modules/` | Owner-provisioned session state and runtime settings, local downloads when produced, and dependencies installed by `npm ci`. These are ignored by Git. |

Keep raw snapshots, authentication state, network responses, reports, and downloads local. Sanitize retained and shared evidence according to the bank's rules. The Excel reporter omits errors, attempt history, step details, attachment bodies, stdout, stderr, traces, screenshots and request payloads, and protects text cells against formula injection. Treat the workbook as sensitive despite these controls and do not publish it automatically. Existing local settings retain failure artifacts. With `CI=true`, capture is disabled and Playwright's built-in list reporter prints results and failure details in the Actions log. Handle those logs according to the bank's evidence policy.

## 5. Understand and run a test

```text
Feature scenario
  -> Generated Playwright test
     -> Step binding uses fixtures to call
        - Page or component for a UI action
        - Verification for an assertion
```

For example, Unlock Access requirements `FR-UNL-002.1` and `FR-UNL-002.2` specify the invalid PAN message and its inline position. The approved case `RIB_UNL_001` carries both outcomes into the scenario. One step resolves `unlockAccess.invalidPanCase` and calls the page method that fills Personal details. The next step selects Continue. The verification resolves `unlockInvalidPanMessage` and checks for the exact text in the region directly below PAN. The test report records the execution outcome. [Requirements](requirements/bandhan-unlock-access.requirements.md) · [Test design](test-cases/bandhan-unlock-access.test-cases.md) · [Traceability](test-cases/bandhan-unlock-access.traceability.md)

`npm run test:list` and `npm test` both run `bddgen` first. List the approved selection, then run it with the same context and filters. A scenario outline collects one test per examples row per matching project. A list result confirms collection only.

```bash
npm run check
npm run test:list -- --grep "RIB_UNL_001 -" --project=automated --no-deps
npm test -- --grep "RIB_UNL_001 -" --project=automated --no-deps --workers=1 --retries=0
npm run report
```

The test run produces two complementary reports. Use `npm run report` for full interactive diagnostics. Open `test-results/reports/playwright-results.xlsx` directly for a portable developer summary containing only final results. Set `combineFeatureSheets` in the Excel reporter options in `playwright.config.ts`: `false` (default) groups rows into Excel-safe, unique feature sheets; `true` places rows from every feature in `Results` and adds a Feature column. Both layouts omit project and source paths and format dates and durations for people. The workbook records the approved case ID only when the scenario or outline title begins with the framework's `<CASE_ID> - ` convention; titles without that prefix retain a blank Case ID rather than an inferred value.

The `automated` project excludes `@manual-otp` cases; the separate `manual-otp` project selects them. There is no active teardown dependency between these projects. Use `--project=automated --no-deps` for unattended execution. Local config allows two workers and pins the manual project to one worker; CI uses one worker. Use `--workers=1` for local banking verification until the selected data is proven isolated. The config defaults to zero retries.

To verify a manual OTP case, list it in the manual project first. Run it headed and have the authorized recipient enter the received code directly when the browser reaches the OTP screen. The shared step waits for six characters and the following step submits the OTP. Automated incorrect-OTP cases generate a six-digit sample at runtime.

```bash
npm run test:list -- --grep "RIB_LOG_001 -" --project=manual-otp --no-deps
npm test -- --grep "RIB_LOG_001 -" --project=manual-otp --no-deps --headed --workers=1 --retries=0
```

| Task | Command |
| --- | --- |
| Typecheck, lint, and check fixture secret storage | `npm run check` |
| Discover defined BDD expressions before adding or changing bindings | `npx --no-install bddgen export` |
| Find existing implementation | `npm run agent:inventory -- steps` or `npm run agent:inventory -- pages` |
| Inspect data, labels, locators, network, or bank settings | `npm run agent:inventory -- data` (also accepts `labels`, `locators`, `network`, or `policies`) |
| Find pending keys across contexts | `npm run agent:inventory -- pending` |
| Prepare encrypted test values locally | `npm run secret:keygen` when a new environment key is needed, then `npm run secret:encrypt` with the approved key set locally |

For a verified API wait, the page method registers the response listener before the action, performs the action, then awaits the response handle. The request must always be browser-observable and match the configured API origin, method, and path. Add correlation when multiple requests can match. Use an observable UI readiness condition for cached, conditional, or server-side operations.

## 6. Diagnose failures and manage changes

1. Reproduce with the same context and exact case ID, one worker, and zero retries. Identify the error, failing binding or method, and relevant state. Inspect the smallest useful snapshot and check sanitized network evidence when synchronization is involved.
2. Classify the cause. Binding or build errors go to implementation, missing values go to data preparation, and environment problems go to the environment owner. Timing failures require a reliable observable readiness condition. A discrepancy with an approved product outcome stays visible and is recorded for triage.
3. For a confirmed locator failure, use the named-session CLI to compare the current element with the discovery evidence. Verify that its purpose, scope, and interaction are intact and that the replacement uniquely identifies it. Apply an eligible repair within the existing locator strategy. Request review if a different strategy is necessary. Changes to asserted copy require approval against the source expectation.
4. Re-run the repaired case and affected consumers with available approved data and any required manual participation. Run the static checks, review the report, and update `STATE.md` and the relevant records. The planner caps repairs at three attempts per scenario and five healed locators per page per run.

For cases that change bank or account state, confirm permissions, account ownership, initial state, and cleanup before execution. Use the owning page's mutation guard for committing actions. After an uncertain submission, reconcile the original outcome through the approved read-only source before another submission. UI results establish the assertions exercised by the test. Compliance coverage requires the applicable approved controls and evidence.

## 7. Find the implemented banking flows

Use the feature directory to find runnable scenarios and the corresponding design records to find case scope, exclusions, and expected results. These summaries describe implemented coverage, regardless of the most recent execution result.

| Flow | Entry and covered behavior | Find it |
| --- | --- | --- |
| Login (`RIB_LOG`) | Prelogin credentials and terms → Proceed → OTP where applicable. Covers terms validation, invalid credentials, User ID length boundaries, incorrect OTP, and successful login with manual OTP. | [Feature directory](../tests/features/login/) · [Cases](test-cases/bandhan-login.test-cases.md) |
| Know Your Customer ID (`RIB_KCID`) | Prelogin Customer ID lookup → mobile number and date of birth → Continue → OTP where applicable. Covers required fields, mobile length, unmatched details, incorrect OTP, and retrieval confirmation with manual OTP. | [Feature directory](../tests/features/customer-id/) · [Cases](test-cases/bandhan-know-customer-id.test-cases.md) |
| Forgot User ID (`RIB_FUID`) | Prelogin Forgot User ID → Customer ID and debit card details → Continue for submission cases. Covers required fields, card length, PIN length, expiry options, and the unlinked-card error after manual OTP. | [Feature directory](../tests/features/forgot-user-id/) · [Cases](test-cases/bandhan-forgot-user-id.test-cases.md) |
| Forgot Password (`RIB_FPWD`) | Prelogin Forgot Password → Customer ID and debit card details. Current scenarios cover required fields, card length, PIN length, and expired options on the form. | [Feature directory](../tests/features/forgot-password/) · [Cases](test-cases/bandhan-forgot-password.test-cases.md) |
| Unlock Access (`RIB_UNL`) | Prelogin locked-out control → Personal details → Continue → OTP where applicable. Covers inline invalid PAN feedback, incorrect OTP, and the incorrect-details and already-unlocked outcomes after manual OTP. | [Feature directory](../tests/features/unlock-access/) · [Cases](test-cases/bandhan-unlock-access.test-cases.md) |
