import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";
import { getRuntimeContext, readEnvConfig } from "./src/core/runtime.js";

const { browserLocale } = getRuntimeContext();
const { baseURL } = readEnvConfig();
const isCi = process.env.CI === "true";

const testDir = defineBddConfig({
  features: "tests/features/**/*.feature",
  // the fixtures file must be listed so playwright-bdd can detect the custom `test` instance
  steps: ["tests/steps/**/*.ts", "src/fixtures/index.ts"],
});

export default defineConfig({
  testDir,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: isCi ? 1 : 2,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  reporter: isCi
    ? [["list"]]
    : [
        ["html", { open: "never" }],
        [
          "./src/reporters/ExcelReporter.ts",
          {
            outputFile: "test-results/reports/playwright-results.xlsx",
            combineFeatureSheets: false,
          },
        ],
      ],
  use: {
    baseURL,
    storageState: isCi ? undefined : process.env.AUTH_STATE || undefined,
    timezoneId: "Asia/Kolkata",
    locale: browserLocale, // same LOCALE value that picks the label file
    trace: isCi ? "off" : "retain-on-first-failure",
    screenshot: isCi ? "off" : "only-on-failure",
    video: isCi ? "off" : "retain-on-first-failure",
    permissions: ["geolocation"],
  },
  projects: [
    {
      name: "automated",
      grepInvert: /@manual-otp/,
      teardown: "manual-otp",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "manual-otp",
      grep: /@manual-otp/,
      grepInvert: /@blocked/,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
});
