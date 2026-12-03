# GitHub Actions

Both workflows use GitHub-hosted Ubuntu, Node.js 24, and npm ci.

## Framework checks

Pull requests and default-branch pushes run type checking, lint, secret:scan, BDD generation and Playwright collection. No banking key or UAT connection is needed. Collection uses https://ci.invalid without executing tests.

secret:scan checks sensitive fields and encrypted data format without decrypting. The existing npm run check retains full authenticated validation for local and UAT runs.

## UAT setup

Create a GitHub environment named uat, restricted to the default branch, with:

| Setting | Kind | Value |
|---|---|---|
| BASE_URL | Variable | Approved UAT portal URL |
| TEST_DATA_ENCRYPTION_KEY | Secret | Existing key matching the encrypted fixtures |

Optional variables: BANK (defaults to bandhan), LOCALE (defaults to en-in), and API_BASE_URL for a verified API wait. Enter the encryption key directly in GitHub; do not commit .env or credentials.

After publishing to the default branch, open **Actions > UAT tests > Run workflow**. Enter a native Playwright grep filter for approved cases, for example `RIB_LOG_(002|006) -`. The workflow lists the matches and executes the same selection with one worker and zero retries. No matches fails the job. Review the listing against your intended cases; regex alternatives are not individually validated.

Manual OTP cases are excluded by the existing automated project. Run them locally with --project=manual-otp --headed. UAT runs are serialized without canceling an active run; GitHub may replace an older pending dispatch. Coordinate local runs against the same accounts separately.

## Results

CI uses fresh browser contexts and disables screenshots, traces and video. The small CI reporter writes case IDs and statuses to logs and the GitHub job summary while suppressing test output and assertion details that could contain decrypted values. Failed, skipped or expected-failing tests do not count as verified. No raw reports are uploaded; reproduce failures locally for detailed diagnostics. Local HTML/Excel reporting is unchanged.

## Local checks

Run npm run check with your existing local key, and npm run secret:scan to check without a key. Inspect a selection without executing it:

```bash
npm run test:list -- --project=automated --no-deps --grep "RIB_LOG_(002|006) -" --reporter=list
```

Hosted execution still needs the GitHub environment setup and the first workflow run after you commit and push.
