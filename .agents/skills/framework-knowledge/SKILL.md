---
name: framework-knowledge
description: Complete map of this repository's Playwright and playwright-bdd framework, covering folder layout, layer rules, naming, runtime context (TEST_ENV, BANK, LOCALE), data, labels and config loading, encrypted data, the API wait registry, fixtures, commands and the inspection scripts. Load this whenever you need to know where something lives or how the framework behaves, and before creating or editing any file.
---

# Framework knowledge

This skill records the framework's conventions and the decisions behind them. It deliberately does not list every page, step or key, because such lists go stale. For the live inventory run the commands in "Ground truth" below.

## Layout

```
playwright.config.ts            reads env vars, sets baseURL and browser locale, BDD config
AGENTS.md  .agents/skills/      agent entry point and skills
docs/
  fsd/                          input documents (humans add these)
  requirements/  test-cases/    agent outputs, traceable
  snapshots/{bank}/{locale}/<page>/<state>.yml   playwright-cli snapshots
  agent-runs/<slug>/            STATE.md, data-requests.md, step-map.md, locator-log.md,
                                healing-log.md, defects.md, dev-requests.md, failures/
scripts/
  secrets.ts                    keygen / encrypt / decrypt / check
  agent/inventory.ts            navigation inventory
src/                            everything reusable
  config/environments/{env}.json     { "<bank>": { baseURL, apiBaseURL? } }
  data/{env}/{bank}/common.json     env+bank data (required)
  data/{env}/{bank}/{locale}.json   only what differs per locale (optional)
  labels/{bank}/{locale}.json       UI text; en-in.json is the fallback; no env level
  locators/*.json                    one file per page or component
  network/*.apis.json                optional wait registry, created only when needed
  pages/  components/  verifications/  api/  fixtures/  core/
  reporters/                    ExcelReporter controls the XLSX file; ExcelWorkbook builds its sheets
tests/                          only what executes
  features/**/*.feature
  steps/*.steps.ts
  api/                          reserved extension point, no plain-spec project configured
```

`src/api/` is reserved for optional test-setup clients. `src/network/` is reserved for optional verified browser-request wait registries. The ZIP does not ship a populated registry or a plain API-spec runner. Add these only in an explicitly scoped task with the necessary project configuration.

`core/` keeps `runtime.ts` as a compatibility export surface. Context, data, labels, environment settings, mutation permissions and JSON reading have separate owners: `runtime-context.ts`, `bank-data.ts`, `bank-labels.ts`, `environment-config.ts`, `mutation-policy.ts` and `json-file.ts`. Import from the focused module in new code. `crypto.ts`, `ApiInterceptor.ts`, `tpl.ts`, `data-key.ts` and `label-key.ts` provide their named behavior. Supporting methods such as `rupeesToPaise` and the India date helpers live in `src/utils/`.

## Layers (each talks only to the one below)

```
feature -> step definitions (thin) -> pages / components / verifications / api clients
        -> locators, labels, data, network registry, config
```

- Step definitions call page methods and verification methods only. No `page.` calls, no selectors, no `expect`.
- Pages hold actions and public readonly locators. No assertions.
- Verifications hold assertions. They receive a page object and labels when needed. Resolve expected copy through `getLabel`.
- Locators are JSON strings used as `page.locator(this.locators.key)`. Role-based locators are built in the page object with `getByRole(role, { name: getLabel(labels, key), exact: true })`. No selector strings in TypeScript.
- Fixtures wire everything. Names: `labels`, `data`, `<area>Page`, `<area>Verify`.

## Runtime context

| Variable | Default | Meaning |
|---|---|---|
| `TEST_ENV` | `dev` | environment (lowercased) |
| `BANK` | `demo` | bank / application (lowercased) |
| `LOCALE` | `en-in` | file names lowercase; the browser gets `en-IN` style casing |
| `BASE_URL`, `API_BASE_URL` | from config | optional overrides, mainly CI |
| `TEST_DATA_ENCRYPTION_KEY` | none | Base64 32-byte key, from `.env` locally or the CI secret store |

The focused readers, also exported through `src/core/runtime.ts` for compatibility, provide the following behavior.

- `getRuntimeContext()` resolves normalized context and browser locale.
- `readBankData({ decrypt: false })` merges common and locale data and returns a copy for the data fixture. `getByKey` decrypts only the selected value. Calling `readBankData()` without this option eagerly decrypts the merged file.
- `readBankLabels()` merges locale labels over the en-in fallback and warns about missing keys. `getLabel` validates each consumed key.
- `readEnvConfig()` validates the required portal URL and any explicitly configured API URL. UI-only cases require only the portal endpoint. Packaged URLs are `.invalid` placeholders, so actual banking runs need the supplied UAT endpoint. The local framework smoke uses an in-memory page.

Data keys are dot paths that resolve to grouped objects, read with `getByKey(data, 'credentials.customer')` from `src/core/data-key.ts`. It throws with the full path if the key is missing or if anything inside the object still holds `__REQUIRED__` (for example `credentials.admin.password`). Related data is grouped in objects, never dotted JSON keys. All pending children of a resolved group block that group, including array entries. Follow data-generator before changing existing shapes.

## Secrets

Sensitive values (email, password, token) are stored as `enc:v1:...` in data files. At runtime, the binding resolves its selected entity through `getByKey`. Agents never manually decrypt or print secrets. `npm run secret:check` fails on plaintext in fields named like password, secret, token or email. Credentials never appear in `.feature` files. Steps take an entity key such as `"credentials.customer"`, or an existing short role key whose binding defines the prefix.

## API waits

Use only guaranteed browser-observable requests. Three explicit steps inside a page method: `intercept` (before the action), perform the action, `wait`. Only responses from the configured `apiBaseURL` count. Add a wait only when the call always fires for that action. Registry entries are paths relative to `apiBaseURL`; `*` matches one path segment. Query parameters are ignored unless the optional `intercept(def, correlate)` predicate checks them. Add request correlation when multiple calls can match. Use UI readiness for cached, conditional or server-side operations.

## Decisions already made (do not re-litigate)

| Decision | Reason |
|---|---|
| Locators in JSON per page, never inline | One place to edit when the UI changes |
| Labels per bank and locale, no env level | Text does not vary by environment |
| `tests/` executes, `src/` is reusable | Clear boundary, shared code reusable by UI and API tests |
| Assertions only in verification classes | Pages stay reusable; checks are visible and reusable |
| Explicit intercept / action / wait | Readable; the interceptor swallows unobserved rejections |
| Credentials only as `enc:v1:` and role keys in scenarios | Keeps plaintext out of tracked data and feature files. Raw browser artifacts still require privacy controls |

## Ground truth commands

| Need | Command |
|---|---|
| Authoritative step expressions | `npx --no-install bddgen export` |
| Scoped navigation inventory | `npm run agent:inventory -- steps` or `pages`, `locators`, `network`, `labels`, `data`, `policies` |
| Data, label, locator and bank-settings placeholder discovery across contexts | `npm run agent:inventory -- pending` |
| List selected cases | `npm run test:list -- --grep "<case ID> -"` |
| Generate and run selected cases | `npm test -- --grep "<case ID> -"` |
| Typecheck, lint and secrets check | `npm run check` |
| Framework smoke | `npm run test:framework` |
| Open HTML report | `npm run report` |

Inventory is a navigation aid. BDD generation validates bindings. Use the native test listing to compare selected case IDs and example/project counts with approved cases. Inspect execution results for skips and failures. The outcome-to-assertion map establishes which requirements each assertion proves.

The runner defaults to one worker, zero retries and `forbidOnly`. Demonstrate application-state isolation before increasing concurrency. Set context variables identically for preparation, generation and execution, including when using Windows. The default supported context is `dev/demo/en-in`. Other contexts need their own config, data, labels and approved URLs.

Protected-page discovery uses owner-provisioned `auth/<env>/<bank>/<locale>/<role>.json`. There is no automatic login-state setup project. Check that the required file exists and the session is usable. Confirm authorized identity in the browser without inspecting token values and ask the owner to refresh expired state. Set `AUTH_STATE` to load saved state through the native Playwright storageState option. Leave it unset for login and fresh-session cases.

Approved requirements and cases are tracked deliberately. `auth/`, raw `.playwright-cli/` output, `docs/snapshots/`, `docs/agent-runs/`, generated specs and reports are ignored local state. Keep these paths sanitized and never publish raw evidence automatically. Curated artifacts can be handed over through an explicitly approved review channel.

Each local Playwright run keeps the full HTML reporter and also writes the developer-focused `test-results/reports/playwright-results.xlsx`. The workbook contains Summary and Environment plus test results. Set `combineFeatureSheets` in the Excel reporter options in `playwright.config.ts` to `false` (default) for one Excel-safe sheet per discovered `.feature` file, or `true` for one `Results` sheet with a Feature column. Each row represents one logical test and contains Case ID, Scenario, optional `Example #n` for Scenario Outline rows, Result and human-readable Duration; project and source paths are omitted. Summary uses a human-readable start date and duration and omits run status. It derives a case ID only from the required `<CASE_ID> - ` title prefix, blocks spreadsheet-formula prefixes, and excludes errors, attempt history, step details, raw attachments, stdout, stderr, traces, screenshots and payloads. Keep the workbook local and apply the bank's evidence handling and retention rules.

The generated BDD output directory (default `.features-gen`) is gitignored. Never edit it.

BDD config note: `playwright.config.ts` lists `src/fixtures/index.ts` in the `steps` option next to `tests/steps/**/*.ts`. playwright-bdd needs the fixtures file there to detect the custom `test` instance; without it `bddgen` fails with "Can't guess test instance".

All module ownership and scenario-title rules in AGENTS.md apply. The standalone framework smoke is the documented exception for in-memory test HTML and its fixed expected result.

## RIB rules

Apply [the banking implementation rules](references/banking-rules.md) for bank applicability, policy inputs, authentication, data protection, transaction reconciliation and module ownership.


For UAT UI setup, set `TEST_ENV=uat` and the supplied `BASE_URL`. The bank file retains only `mutationPermissions` and an empty `policies` object. Extra metadata is optional, and modules/rails need no duplicate configuration list. `API_BASE_URL` is supplied only for a verified API test or wait.
