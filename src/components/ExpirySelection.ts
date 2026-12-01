import type { Locator, Page } from '@playwright/test';
import { currentMonthInIndia, currentYearInIndia } from '../utils/india-date.js';

export class ExpirySelection {
  constructor(
    private readonly page: Page,
    private readonly month: Locator,
    private readonly year: Locator,
    private readonly options: Locator,
  ) {}

  async openYearOptions(): Promise<void> {
    await this.year.click();
  }

  async openMonthOptions(): Promise<void> {
    await this.month.click();
  }

  async selectEarliestAvailableMonth(missingMonthMessage: string): Promise<void> {
    await this.openMonthOptions();
    const currentMonth = currentMonthInIndia();
    const availableMonths = (await this.options.allTextContents())
      .map((label) => ({ label: label.trim(), month: Number(label.trim()) }))
      .filter(({ month }) => Number.isInteger(month) && month >= currentMonth)
      .sort((left, right) => left.month - right.month);
    const selectedMonth = availableMonths[0];
    if (!selectedMonth) throw new Error(missingMonthMessage);
    await this.selectOption(selectedMonth.label);
  }

  async selectCurrentYear(): Promise<void> {
    await this.selectOption(currentYearInIndia().toString());
  }

  async selectNextYear(): Promise<void> {
    await this.selectOption((currentYearInIndia() + 1).toString());
  }

  async selectOption(name: string): Promise<void> {
    await this.page.getByRole('option', { name, exact: true }).click();
  }
}
