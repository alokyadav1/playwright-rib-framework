import { appendFile } from 'node:fs/promises';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

/** Prevent decrypted values in test output and assertion errors reaching CI logs. */
export default class CiReporter implements Reporter {
  private failed = false;
  private readonly rows = ['| Case ID | Result |', '|---|---|'];

  printsToStdio(): boolean { return true; }
  onStdOut(): void {}
  onStdErr(): void {}

  onError(): void {
    this.failed = true;
    process.stdout.write('Runner error; reproduce locally for detailed diagnostics.\n');
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const id = test.titlePath()
      .map((title) => title.match(/^([A-Z][A-Z0-9_]*_\d+) - /)?.[1])
      .find(Boolean) ?? 'unmapped';
    const passed = result.status === 'passed' && test.expectedStatus === 'passed' && result.retry === 0;
    this.failed ||= !passed;
    const status = passed ? 'passed' : result.status === 'passed' ? 'not verified' : result.status;
    this.rows.push(`| ${id} | ${status} |`);
    process.stdout.write(`${id}: ${status}\n`);
  }

  async onEnd(run: FullResult): Promise<{ status: 'failed' } | void> {
    const summary = `Run: ${this.failed ? 'failed' : run.status}\n\n${this.rows.join('\n')}\n`;
    process.stdout.write(summary);
    if (process.env.GITHUB_STEP_SUMMARY) {
      try {
        await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
      } catch {
        this.failed = true;
        process.stdout.write('Could not write the GitHub step summary.\n');
      }
    }
    if (this.failed) return { status: 'failed' };
  }
}
