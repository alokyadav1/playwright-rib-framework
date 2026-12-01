import { mkdir, rename, rm } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import ExcelJS from "exceljs";
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from "@playwright/test/reporter";

type ReporterOptions = {
  outputFile?: string;
};

const DEFAULT_OUTPUT = "test-results/reports/playwright-results.xlsx";
const CASE_ID = /^([A-Z][A-Z0-9_]*_\d+)\s+-\s+/;
const FORMULA_PREFIX = /^[=+\-@]/;

function safeCell(value: string): string {
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

function caseIdFromTitle(title: string): string {
  return title.match(CASE_ID)?.[1] ?? "";
}

function featureSheetName(feature: string, usedNames: Set<string>): string {
  const sanitized = feature.replace(/[\\/?*[\]:]/g, " ").replace(/^'+|'+$/g, "").trim() || "Feature";
  let sequence = 1;
  let name = sanitized.slice(0, 31);
  while (usedNames.has(name.toLowerCase())) {
    sequence += 1;
    const suffix = ` (${sequence})`;
    name = `${sanitized.slice(0, 31 - suffix.length)}${suffix}`;
  }
  usedNames.add(name.toLowerCase());
  return name;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;

  const totalSeconds = ms / 1000;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  parts.push(`${seconds.toFixed(seconds < 10 ? 1 : 0)}s`);
  return parts.join(" ");
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function featureFileName(file: string): string {
  return basename(file)
    .replace(/\.feature\.spec\.[cm]?[jt]s$/, "")
    .replace(/\.feature$/, "");
}

function scenarioDetails(test: TestCase): { caseId: string; scenario: string; example: string } {
  const isOutlineExample = /^Example #\d+$/.test(test.title);
  const title = isOutlineExample ? (test.titlePath().at(-2) ?? test.title) : test.title;
  return {
    caseId: caseIdFromTitle(title),
    scenario: title.replace(CASE_ID, ""),
    example: isOutlineExample ? test.title : "",
  };
}

function finalResult(test: TestCase): TestResult | undefined {
  return test.results.at(-1);
}

function reportStatus(result: TestResult | undefined): string {
  if (!result) return "not run";
  return result.status === "timedOut" ? "failed" : result.status;
}

function styleSheet(sheet: ExcelJS.Worksheet): void {
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } };
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E78" } };
  sheet.getRow(1).alignment = { vertical: "middle" };
  sheet.columns.forEach((column) => {
    column.width = Math.min(Math.max(column.width ?? 12, 12), 60);
  });
}

export default class ExcelReporter implements Reporter {
  private readonly outputFile: string;
  private config?: FullConfig;
  private suite?: Suite;

  constructor(options: ReporterOptions = {}) {
    this.outputFile = resolve(options.outputFile ?? DEFAULT_OUTPUT);
  }

  printsToStdio(): boolean {
    return false;
  }

  onBegin(config: FullConfig, suite: Suite): void {
    this.config = config;
    this.suite = suite;
  }

  async onEnd(result: FullResult): Promise<{ status: "failed" } | void> {
    try {
      await this.writeWorkbook(result);
    } catch {
      console.warn(`Excel report generation failed for ${this.outputFile}`);
      return { status: "failed" };
    }
  }

  private async writeWorkbook(run: FullResult): Promise<void> {
    if (!this.config || !this.suite) throw new Error("Reporter was not initialized");

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Playwright RIB framework";
    workbook.created = run.startTime;
    workbook.modified = new Date();

    this.addSummary(workbook, run);
    this.addEnvironment(workbook);
    this.addFeatureSheets(workbook);

    await mkdir(dirname(this.outputFile), { recursive: true });
    const temporaryFile = `${this.outputFile}.${process.pid}.tmp`;
    try {
      await workbook.xlsx.writeFile(temporaryFile);
      await rename(temporaryFile, this.outputFile);
    } finally {
      await rm(temporaryFile, { force: true });
    }
  }

  private addSummary(workbook: ExcelJS.Workbook, run: FullResult): void {
    const tests = this.suite!.allTests();
    const counts = new Map<string, number>();
    for (const test of tests) {
      const status = reportStatus(finalResult(test));
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }

    const sheet = workbook.addWorksheet("Summary");
    sheet.columns = [{ width: 28 }, { width: 32 }];
    sheet.addRows([
      ["Metric", "Value"],
      ["Started", formatDate(run.startTime)],
      ["Duration", formatDuration(run.duration)],
      ["Total tests", tests.length],
      ["Passed", counts.get("passed") ?? 0],
      ["Failed", counts.get("failed") ?? 0],
      ["Skipped", counts.get("skipped") ?? 0],
      ["Interrupted", counts.get("interrupted") ?? 0],
      ["Not run", counts.get("not run") ?? 0],
    ]);
    styleSheet(sheet);
  }

  private addResultSheet(
    workbook: ExcelJS.Workbook,
    name: string,
    tests: TestCase[],
  ): void {
    const sheet = workbook.addWorksheet(name);
    sheet.columns = [
      { header: "Case ID", key: "caseId", width: 20 },
      { header: "Scenario", key: "scenario", width: 48 },
      { header: "Example", key: "example", width: 14 },
      { header: "Result", key: "status", width: 14 },
      { header: "Duration", key: "duration", width: 18 },
    ];
    for (const test of tests) {
      const final = finalResult(test);
      const scenario = scenarioDetails(test);
      sheet.addRow({
        caseId: safeCell(scenario.caseId),
        scenario: safeCell(scenario.scenario),
        example: scenario.example,
        status: reportStatus(final),
        duration: final ? formatDuration(final.duration) : "",
      });
    }
    styleSheet(sheet);
  }

  private addFeatureSheets(workbook: ExcelJS.Workbook): void {
    const testsByFeature = new Map<string, TestCase[]>();
    for (const test of this.suite!.allTests()) {
      const featureFile = test.location.file;
      testsByFeature.set(featureFile, [...(testsByFeature.get(featureFile) ?? []), test]);
    }

    const usedNames = new Set(workbook.worksheets.map((sheet) => sheet.name.toLowerCase()));
    for (const [featureFile, tests] of testsByFeature) {
      const feature = featureFileName(featureFile) || "Feature";
      this.addResultSheet(workbook, featureSheetName(feature, usedNames), tests);
    }
  }

  private addEnvironment(workbook: ExcelJS.Workbook): void {
    const sheet = workbook.addWorksheet("Environment");
    sheet.columns = [{ width: 28 }, { width: 60 }];
    sheet.addRows([
      ["Setting", "Value"],
      ["TEST_ENV", safeCell(process.env.TEST_ENV ?? "dev")],
      ["BANK", safeCell(process.env.BANK ?? "demo")],
      ["LOCALE", safeCell(process.env.LOCALE ?? "en-in")],
      ["CI", process.env.CI ? "true" : "false"],
      ["Projects", safeCell(this.config!.projects.map((project) => project.name).join(", "))],
      ["Workers", this.config!.workers],
      ["Retries", Math.max(...this.config!.projects.map((project) => project.retries), 0)],
    ]);
    styleSheet(sheet);
  }
}
