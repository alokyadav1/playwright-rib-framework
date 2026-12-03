# GitHub Actions

Two workflows use GitHub-hosted Ubuntu and Node.js 24. The repository owner commits and pushes the changes; agents do not commit or push.

## Automatic checks

`Framework checks` runs on pull requests and default-branch pushes. Other branch pushes create a skipped job; their pull requests receive their own checks. Make `Framework checks` required in your branch rules if it should block merging.

The job runs `npm ci`, `npm run check:ci`, and `npm run test:list`. It checks types, lint, sensitive field storage, encrypted envelope format, CI contract tests, BDD generation, and collection of both projects. It never opens a browser or contacts UAT. Collection uses `TEST_ENV=uat`, `BANK=bandhan`, `LOCALE=en-in`, and the reserved `https://ci.invalid` placeholder URL.

PR checks receive no banking secrets. `secret:scan` checks encryption format without decrypting; it cannot authenticate ciphertext. The existing `secret:check` and `npm run check` retain full authenticated validation. Both allow `__REQUIRED__` placeholders; consuming one during a selected scenario still fails through the data/label readers.

## GitHub setup

Create a repository environment named `uat` under **Settings → Environments**. Restrict its deployment branches to the default branch. Add required reviewers if your execution process requires them and your repository plan supports them. The workflow itself also restricts execution to the default branch.

Configure these environment entries:

| Kind | Name | Value |
|---|---|---|
| Variable | `BASE_URL` | Required approved UAT portal URL, without embedded credentials. |
| Variable | `BANK` | Optional; defaults to `bandhan`. Other banks require compatible approved cases and configuration/data/labels. |
| Variable | `LOCALE` | Optional; defaults to `en-in`. |
| Variable | `API_BASE_URL` | Optional; only for an existing verified API wait. |
| Secret | `TEST_DATA_ENCRYPTION_KEY` | Existing Base64 32-byte key matching committed `enc:v1:` fixtures. Enter directly in GitHub's secret UI. |

Never commit `.env`, plaintext credentials or auth-state files. These prelogin/login cases use fresh contexts; CI ignores `AUTH_STATE`. Hosted-runner access to UAT was confirmed for this setup. Test account readiness still needs to be established for selected cases.

## Manual UAT execution

After the workflows reach the default branch, select **Actions → UAT tests → Run workflow**. Choose the default branch and enter exact approved case IDs separated by commas. For example, `RIB_LOG_002,RIB_LOG_006` selects the terms-validation case and four User ID boundary examples. This illustrates selection syntax; it is not authorization for extra cases.

The workflow validates configuration and encrypted fixtures, lists the requested selection, installs Chromium, and executes the existing `automated` project. It uses the same generated filter for listing and running:

```bash
npm run test:list -- --project=automated --no-deps --grep "$CASE_GREP" --reporter=./src/reporters/CiReporter.ts
npm test -- --project=automated --no-deps --grep "$CASE_GREP" --workers=1 --retries=0
```

`CASE_GREP` is generated from validated IDs; inputs cannot contain shell commands or arbitrary regexes. Collection fails when any requested ID is absent, including misspelled, commented-out or manual OTP cases. Outlines select all examples. Review collection counts in the job summary; listing is not execution evidence.

Manual OTP cases stay outside unattended coverage and continue to run locally with `--project=manual-otp --headed` and the authorized recipient. Do not bypass OTP or remove their tags to include them in CI.

UAT uses one worker, zero retries, and repository-wide concurrency without canceling an active run. GitHub keeps one pending run and may replace an older pending dispatch; this is not a durable FIFO queue. Coordinate local runs using the same accounts separately. Reconcile uncertain security or financial outcomes before manually rerunning a job.

## Reports

With `CI=true`, Playwright uses `CiReporter` and disables screenshots, traces and video. Logs and the GitHub job summary contain only case IDs, counts, statuses and durations. Scenario titles, stdout/stderr, assertion messages, attachments and raw runner errors are omitted. Outline examples have separate result rows. Skipped, expected-failing, retried, interrupted and unexecuted tests are not verified and fail the UAT job; runner errors also fail it.

Collection and execution append separate tables to the job summary. Earlier setup errors appear in the failing workflow step. No HTML, Excel or browser artifacts are uploaded. Reproduce failures locally for detailed diagnosis under the bank's evidence policy. Artifact publication needs an agreed access and retention policy.

Normal local runs retain their existing HTML/Excel reports, two-worker configuration and failure capture. Continue using `--workers=1` for banking verification until data isolation is demonstrated, and follow the bank's capture approval rules.

## Local validation

`npm run check:ci` needs no banking encryption key; `npm run check` still needs the matching key when encrypted data is present. `npm run test:ci` exercises selection validation, scanning and reporting without UAT.

To reproduce collection in a separate PowerShell terminal:

```powershell
$env:CI = 'true'
$env:CI_LIST_ONLY = 'true'
$env:TEST_ENV = 'uat'
$env:BANK = 'bandhan'
$env:LOCALE = 'en-in'
$env:BASE_URL = 'https://ci.invalid'
npm run test:list -- --reporter=./src/reporters/CiReporter.ts
```

Remove these temporary overrides before local UAT execution. Never execute scenarios against the placeholder URL. Local validation does not establish that hosted UAT passed; inspect the first Actions run after setup and publishing.
