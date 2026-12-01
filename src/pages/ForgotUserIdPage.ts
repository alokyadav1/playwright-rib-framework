import type { Locator, Page } from "@playwright/test";
import { ExpirySelection } from "../components/ExpirySelection.js";
import { OtpEntry } from "../components/OtpEntry.js";
import { getLabel } from "../core/label-key.js";
import type { Labels } from "../core/bank-labels.js";
import forgotUserIdLocators from "../locators/forgotUserId.json" with { type: "json" };
import { currentYearInIndia } from "../utils/india-date.js";
import { BasePage } from "./BasePage.js";

export type UnassociatedCardProfile = {
  customerId: string;
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  atmPin: string;
};

export class ForgotUserIdPage extends BasePage {
  readonly customerIdInput: Locator;
  readonly cardNumberInput: Locator;
  readonly atmPinInput: Locator;
  readonly expiryMonthSelect: Locator;
  readonly expiryYearSelect: Locator;
  readonly continueButton: Locator;
  readonly customerIdMessageContainer: Locator;
  readonly cardNumberMessageContainer: Locator;
  readonly expiryMonthMessageContainer: Locator;
  readonly atmPinMessageContainer: Locator;
  readonly expiryOptions: Locator;
  readonly otpInput: Locator;
  readonly otpSubmitButton: Locator;
  readonly resultAlert: Locator;
  private readonly expirySelection: ExpirySelection;

  constructor(page: Page, labels: Labels) {
    super(page, forgotUserIdLocators);
    this.customerIdInput = page.getByRole("textbox", {
      name: getLabel(labels, "fuidCustomerIdField"),
      exact: true,
    });
    this.cardNumberInput = page.getByRole("textbox", {
      name: getLabel(labels, "fuidCardNumberField"),
      exact: true,
    });
    this.atmPinInput = page.getByRole("textbox", {
      name: getLabel(labels, "fuidAtmPinField"),
      exact: true,
    });
    const expiryWidgets = this.element("expirySelectWidget");
    this.expiryMonthSelect = expiryWidgets.filter({ hasText: "MM" });
    this.expiryYearSelect = expiryWidgets.filter({
      hasText: currentYearInIndia().toString(),
    });
    this.continueButton = page.getByRole("button", {
      name: getLabel(labels, "fuidContinueButton"),
      exact: true,
    });
    const textWidgets = this.element("textInputWidget");
    const pinWidget = this.element("pinInputWidget").filter({
      has: this.atmPinInput,
    });
    this.customerIdMessageContainer = this.element(
      "inlineMessageContainer",
      textWidgets.filter({ has: this.customerIdInput }),
    );
    this.cardNumberMessageContainer = this.element(
      "inlineMessageContainer",
      textWidgets.filter({ has: this.cardNumberInput }),
    );
    this.expiryMonthMessageContainer = this.element(
      "inlineMessageContainer",
      expiryWidgets.filter({ hasText: "MM" }),
    );
    this.atmPinMessageContainer = this.element(
      "inlineMessageContainer",
      pinWidget,
    );
    this.expiryOptions = page.getByRole("option");
    this.expirySelection = new ExpirySelection(page, this.expiryMonthSelect, this.expiryYearSelect, this.expiryOptions);
    const otpEntry = new OtpEntry(page, labels);
    this.otpInput = otpEntry.input;
    this.otpSubmitButton = otpEntry.submitButton;
    this.resultAlert = page.getByRole("alert");
  }

  async submit(): Promise<void> {
    await this.continueButton.click();
  }

  async enterCardSample(value: string): Promise<void> {
    await this.cardNumberInput.fill("");
    await this.cardNumberInput.pressSequentially(value);
  }

  async enterCustomerId(customerId: string): Promise<void> {
    await this.customerIdInput.fill(customerId);
  }

  async enterAtmPin(pin: string): Promise<void> {
    await this.atmPinInput.fill(pin);
  }

  async selectExpiry({ expiryMonth, expiryYear }: UnassociatedCardProfile): Promise<void> {
    await this.expiryYearSelect.click();
    await this.page.getByRole("option", { name: expiryYear, exact: true }).click();
    await this.expiryMonthSelect.click();
    await this.page.getByRole("option", { name: expiryMonth, exact: true }).click();
  }

  modalIcon(modal: Locator): Locator {
    return this.element("modalIcon", modal);
  }

  async selectEarliestAvailableExpiryMonth(): Promise<void> {
    await this.expirySelection.selectEarliestAvailableMonth("No non-expired expiry month is available");
  }

  async openExpiryYearOptions(): Promise<void> {
    await this.expirySelection.openYearOptions();
  }

  async openExpiryMonthOptions(): Promise<void> {
    await this.expirySelection.openMonthOptions();
  }

  async selectCurrentExpiryYearFromOpenOptions(): Promise<void> {
    await this.expirySelection.selectCurrentYear();
  }

  async selectEarliestFutureExpiryYearFromOpenOptions(): Promise<void> {
    await this.expirySelection.selectNextYear();
  }
}
