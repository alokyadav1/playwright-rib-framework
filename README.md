# Playwright RIB framework

Use an IDE coding assistant to turn an FSD into reviewed cases, Gherkin, step definitions, page actions and verification methods. Start with AGENTS.md and load only the skills needed for the current stage.

For a first-time walkthrough, see the [framework workflow guide](docs/framework-workflow.md). It explains the repository layout, agent checkpoints, generated files, and how to run or repair a case.

GitHub Actions supports manually selected UAT cases. See [GitHub Actions setup](docs/github-actions.md) for variables, secrets, execution and result handling.

## Setup

Requires Node.js 24 and npm.

```bash
npm ci
npx --no-install playwright install chromium
```

Copy `.env.example` to `.env`. For the supplied Bandhan suites, set `TEST_ENV=uat`, `BANK=bandhan`, and `LOCALE=en-in`. Set `BASE_URL` to the approved portal URL or remove the template placeholder to use the URL configured for that environment and bank. Supply `API_BASE_URL` only when a verified browser request wait needs it.

Store verified data in `src/data/<env>/<bank>/common.json` with optional locale overrides. UI text lives in `src/labels/<bank>/<locale>.json`. Locators live in the owning module JSON. Unknown values remain `__REQUIRED__`, and selected cases needing them remain blocked. Encrypt sensitive values locally with `npm run secret:encrypt`.

## Run

```bash
npm run check
npm run test:list -- --grep "RIB_UNL_001 -" --project=automated --no-deps
npm test -- --grep "RIB_UNL_001 -" --project=automated --no-deps --workers=1 --retries=0
npm run report
```

The test command generates BDD specs and calls Playwright directly. It accepts ordinary Playwright filters and options. Compare listed case IDs and expected example/project counts with the approved cases. Inspect the report before claiming completion, including skips, failures and missing expected cases. Case IDs belong at the start of scenario and outline titles, followed by ` - `. Tags describe area or suite grouping.

Local Playwright runs write both the interactive HTML report in `playwright-report/` and the developer-focused Excel workbook at `test-results/reports/playwright-results.xlsx`. `npm run report` opens the HTML report; open the `.xlsx` file directly for the Summary and Environment worksheets plus test results. Set `combineFeatureSheets` in the Excel reporter options in `playwright.config.ts`: `false` (default) creates one sheet per discovered `.feature` file; `true` puts all scenarios in a `Results` sheet with a Feature column. Both layouts include the case ID, scenario, optional outline example, final result, and human-readable duration. Summary dates and durations are also formatted for people. With `CI=true`, Playwright's built-in list reporter prints results and failure details in the Actions log instead.

Use `--project=automated --no-deps` for unattended runs. The `manual-otp` project is separate; run it with `--project=manual-otp --headed` and an authorized OTP recipient. Keep one worker and zero retries until test data isolation is demonstrated. Reconcile an uncertain transfer submission through the approved read-only source before any further submission. All application page adapters require verified selectors and approved FSD behavior.

## Authentication

Contexts start fresh by default. If an account-summary or other authenticated case should reuse a provisioned session, set AUTH_STATE to `auth/<env>/<bank>/<locale>/<role>.json`. Playwright loads that file through its storageState option. Leave AUTH_STATE unset for login, MFA and fresh-session tests. Use only the challenge arrangement required by the actual FSD and authorized test system.

## Structure

| Path | Purpose |
|---|---|
| docs/fsd, docs/requirements, docs/test-cases | Source specifications and reviewed design outputs |
| tests/features, tests/steps | Executable Gherkin and thin bindings |
| src/pages, src/verifications, src/fixtures | Module-owned actions, assertions and lazy wiring |
| src/data, src/labels, src/locators | Context data, expected copy and selectors |
| src/core/runtime.ts | Context loading, optional API config and mutation switches |
| src/reporters/ExcelReporter.ts | Sanitized Excel execution report generated alongside Playwright HTML |
| src/utils/utils.ts | Supporting methods, including exact INR-to-paise conversion |
| scripts/agent/inventory.ts | Existing methods, steps and key discovery |

Login, Session, Accounts, Beneficiaries, Transfers and Statements own their respective files. Cross-module scenarios reuse these files. Add shared components only when actual consumers need them.

## Bank settings

Keep `src/config/banks/<bank>.json` for the two explicit mutation permissions and future policy values. Ordinary page actions need no profile metadata, module registry or execution manifest. Use the runtime mutation guard from the owning page before adding a beneficiary, submitting a transfer, or performing another committing action that requires authorization.

## Artifacts and reporting

CI disables trace, screenshot and video capture and uploads no raw artifacts. Existing local settings retain failure artifacts; use capture only with the bank's approval. Raw reports, including the HTML report and Excel workbook, auth state and downloads may contain sensitive data. Keep them in ignored local paths and follow the bank's approved handling and retention rules. The Excel reporter contains final-result metadata only and excludes errors, raw attachments, stdout, stderr, traces, screenshots and request payloads; this does not make the workbook safe to publish automatically. Record selected IDs, context, commands, missing inputs and sanitized results in STATE.md. Report verified, failed and blocked cases separately. A passing UI suite proves its asserted outcomes and does not certify regulatory compliance.
