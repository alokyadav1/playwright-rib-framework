import { appendFileSync } from 'node:fs';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { parseCaseIds } from '../utils/case-selection.js';

type Options = { listOnly?: boolean; caseIds?: string; summaryFile?: string };

function caseId(test: TestCase): string {
  for (const title of [...test.titlePath()].reverse()) {
    const id = title.match(/^([A-Z][A-Z0-9_]*_\d+) - /)?.[1];
    if (id) return id;
  }
  return 'UNMAPPED';
}

/** Only fixed status metadata reaches CI logs or the GitHub step summary. */
export default class CiReporter implements Reporter {
  private tests: TestCase[] = [];
  private readonly listOnly: boolean;
  private readonly requested: string[];
  private readonly summaryFile?: string;
  private problems: string[] = [];

  constructor(options: Options = {}) {
    this.listOnly = options.listOnly ?? process.env.CI_LIST_ONLY === 'true';
    this.summaryFile = options.summaryFile ?? process.env.GITHUB_STEP_SUMMARY;
    const selection = options.caseIds ?? process.env.CASE_IDS;
    this.requested = selection === undefined ? [] : parseCaseIds(selection);
  }

  printsToStdio(): boolean { return true; }

  // Playwright output and assertion errors may contain decrypted fixture values.
  onStdOut(): void {}
  onStdErr(): void {}
  onError(): void { this.problems.push('Runner error; raw diagnostics withheld.'); }

  onBegin(_config: FullConfig, suite: Suite): void {
    this.tests = suite.allTests();
    if (!this.tests.length) this.problems.push('No tests collected.');
    const found = new Set(this.tests.map(caseId));
    if (found.has('UNMAPPED')) this.problems.push('A collected test has no case ID title prefix.');
    if (this.requested.length) {
      const missing = this.requested.filter((id) => !found.has(id));
      if (missing.length) this.problems.push(`Requested cases not collected: ${missing.join(', ')}.`);
      if ([...found].some((id) => !this.requested.includes(id))) {
        this.problems.push('Collection contains cases outside the requested selection.');
      }
      if (this.tests.some((test) => test.parent.project()?.name !== 'automated')) {
        this.problems.push('UAT dispatch only supports the automated project.');
      }
    }
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    process.stdout.write(`${caseId(test)}: ${result.status}\n`);
  }

  async onEnd(run: FullResult): Promise<{ status: 'failed' } | void> {
    const lines = [this.listOnly ? '### Test collection' : '### UAT results', ''];
    if (this.listOnly) {
      const counts = new Map<string, number>();
      for (const test of this.tests) counts.set(caseId(test), (counts.get(caseId(test)) ?? 0) + 1);
      lines.push('| Case ID | Test instances |', '|---|---:|');
      for (const [id, count] of counts) lines.push(`| ${id} | ${count} |`);
    } else {
      lines.push('| Case ID | Result | Duration (ms) |', '|---|---|---:|');
      for (const test of this.tests) {
        const result = test.results.at(-1);
        const status = result?.status ?? 'not run';
        const verified = result?.status === 'passed' && test.expectedStatus === 'passed'
          && test.results.length === 1 && result.retry === 0;
        if (!verified) this.problems.push(`${caseId(test)} was not verified in a single successful attempt.`);
        lines.push(`| ${caseId(test)} | ${verified ? 'passed' : status === 'passed' ? 'not verified' : status} | ${Math.round(result?.duration ?? 0)} |`);
      }
    }
    if (run.status !== 'passed') this.problems.push(`Runner status: ${run.status}.`);
    lines.push('', `Total test instances: ${this.tests.length}.`);
    if (this.requested.length) lines.push('Manual OTP cases are outside this unattended selection.');
    for (const problem of new Set(this.problems)) lines.push(`- ${problem}`);
    const summary = `${lines.join('\n')}\n`;
    process.stdout.write(summary);
    if (this.summaryFile) {
      try {
        appendFileSync(this.summaryFile, `${summary}\n`);
      } catch {
        this.problems.push('Could not write the GitHub step summary.');
        process.stdout.write('Could not write the GitHub step summary.\n');
      }
    }
    if (this.problems.length) return { status: 'failed' };
  }
}
