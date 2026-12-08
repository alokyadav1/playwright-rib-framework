import { mkdir, rename, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { FullConfig, FullResult, Reporter, Suite } from "@playwright/test/reporter";
import { ExcelWorkbookBuilder, type ExcelWorkbookOptions } from "./ExcelWorkbook.js";

type ReporterOptions = ExcelWorkbookOptions & { outputFile?: string };
const DEFAULT_OUTPUT = "test-results/reports/playwright-results.xlsx";

export default class ExcelReporter implements Reporter {
  private readonly outputFile: string;
  private readonly options: ReporterOptions;
  private config?: FullConfig;
  private suite?: Suite;

  constructor(options: ReporterOptions = {}) {
    this.options = options;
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

    const workbook = new ExcelWorkbookBuilder(this.config, this.suite, this.options).build(run);

    await mkdir(dirname(this.outputFile), { recursive: true });
    const temporaryFile = `${this.outputFile}.${process.pid}.tmp`;
    try {
      await workbook.xlsx.writeFile(temporaryFile);
      await rename(temporaryFile, this.outputFile);
    } finally {
      await rm(temporaryFile, { force: true });
    }
  }
}
