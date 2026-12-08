import { basename } from "node:path";
import ExcelJS from "exceljs";
import type { FullConfig, FullResult, Suite, TestCase, TestResult } from "@playwright/test/reporter";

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

export type ExcelWorkbookOptions = {
  combineFeatureSheets?: boolean;
};

export class ExcelWorkbookBuilder {
  private readonly combineFeatureSheets: boolean;

  constructor(
    private readonly config: FullConfig,
    private readonly suite: Suite,
    options: ExcelWorkbookOptions = {},
  ) {
    this.combineFeatureSheets = options.combineFeatureSheets ?? false;
  }

  build(run: FullResult): ExcelJS.Workbook {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Playwright RIB framework";
    workbook.created = run.startTime;
    workbook.modified = new Date();
    this.addSummary(workbook, run);
    this.addEnvironment(workbook);
    if (this.combineFeatureSheets) {
      this.addCombinedFeatureSheet(workbook);
    } else {
      this.addFeatureSheets(workbook);
    }
    return workbook;
  }

  private addSummary(workbook: ExcelJS.Workbook, run: FullResult): void {
    const tests = this.suite.allTests();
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
    includeFeature = false,
  ): void {
    const sheet = workbook.addWorksheet(name);
    sheet.columns = [
      ...(includeFeature ? [{ header: "Feature", key: "feature", width: 28 }] : []),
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
        ...(includeFeature
          ? { feature: safeCell(featureFileName(test.location.file) || "Feature") }
          : {}),
        caseId: safeCell(scenario.caseId),
        scenario: safeCell(scenario.scenario),
        example: scenario.example,
        status: reportStatus(final),
        duration: final ? formatDuration(final.duration) : "",
      });
    }
    styleSheet(sheet);
  }

  private addCombinedFeatureSheet(workbook: ExcelJS.Workbook): void {
    this.addResultSheet(workbook, "Results", this.suite.allTests(), true);
  }

  private addFeatureSheets(workbook: ExcelJS.Workbook): void {
    const testsByFeature = new Map<string, TestCase[]>();
    for (const test of this.suite.allTests()) {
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
      ["Workers", this.config.workers],
      ["Retries", Math.max(...this.config.projects.map((project) => project.retries), 0)],
    ]);
    styleSheet(sheet);
  }
}
