# GitHub Actions

The manual UAT workflow uses GitHub-hosted Ubuntu, Node.js 24, and npm ci. Pushes and pull requests do not trigger framework checks. Run npm run check locally before committing.

## UAT setup

Create a GitHub environment named uat, restricted to the default branch, with:

| Setting | Kind | Value |
|---|---|---|
| BASE_URL | Variable | Approved UAT portal URL |
| TEST_DATA_ENCRYPTION_KEY | Secret | Existing key matching the encrypted fixtures |

Optional variables: BANK (defaults to bandhan), LOCALE (defaults to en-in), and API_BASE_URL for a verified API wait. Enter the encryption key directly in GitHub; do not commit .env or credentials.

After publishing to the default branch, open **Actions > UAT tests > Run workflow**. Enter a native Playwright grep filter for approved cases, for example `RIB_LOG_(002|006) -`. The workflow validates encrypted fixtures with the configured key, lists the matches and executes the same selection with one worker and zero retries. No matches fails the job. Review the listing against your intended cases; regex alternatives are not individually validated.

Manual OTP cases are excluded by the existing automated project. Run them locally with --project=manual-otp --headed. UAT runs are serialized without canceling an active run; GitHub may replace an older pending dispatch. Coordinate local runs against the same accounts separately.

## Results

CI uses Playwright's built-in list reporter, which prints test results and failure details in the Actions log. Playwright's standard exit status determines the job result; skipped and expected-failing tests follow its normal behavior. There is no custom job summary. Assertion details and test output can include input values, so handle the logs according to the bank's evidence policy. CI uses fresh browser contexts, disables screenshots, traces and video, and uploads no raw reports. Local HTML/Excel reporting is unchanged.

## Local checks

Run npm run check with your existing local key, and npm run secret:scan to check without a key. Inspect a selection without executing it:

```bash
npm run test:list -- --project=automated --no-deps --grep "RIB_LOG_(002|006) -" --reporter=list
```

Hosted execution still needs the GitHub environment setup and the first workflow run after you commit and push.
