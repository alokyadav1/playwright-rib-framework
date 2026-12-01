---
name: coding-standards
description: Keep framework code, JSON and Gherkin changes maintainable when implementing approved test cases. Use with the owning workflow skill to review SOLID responsibilities, dependencies, reuse and compatibility before adding or changing implementation.
---

# Coding standards and SOLID review

Apply this skill when stage 5 adds or changes implementation, and when reviewing existing implementation. `planner-workflow` owns scope and checkpoints; `gherkin-bdd` owns feature text and step expressions; `page-verification` owns page and assertion mechanics. Follow those skills for their details.

## Before editing

Trace each approved outcome through its scenario, binding, page action or verification, and data or label key. Inspect the relevant inventory and existing consumers. Reuse an implementation only when its intent and behavior match. Keep expected outcomes and safety guards intact when moving code.

## SOLID decisions

- **Single responsibility:** Put each behavior in its owner. A step resolves inputs and calls one page or verification method; a page performs actions and exposes locators; a verification asserts outcomes; a component owns UI behavior demonstrated on more than one page; a fixture wires dependencies. Keep data loading, policy checks and report formatting in their focused core or reporter modules. Do not combine actions and assertions to save a file.
- **Open/closed:** Add a case through existing business methods, data keys, label keys and locators when they fit. Extend the owning module for genuinely new behavior. Avoid case-ID conditionals, duplicated page variants and edits to unrelated modules. Change an existing abstraction when its actual contract must change; do not create speculative extension points.
- **Liskov substitution:** A new `BasePage` subclass must preserve the base page contract. When extracting or replacing an implementation, preserve public methods, return and failure behavior, action order, waits, mutation guards and existing consumers unless the approved requirement explicitly changes them. Composition is preferable when there is no true subtype relationship.
- **Interface segregation:** Give a constructor or step only the labels, data, locators, page objects or API waits it actually uses. Prefer narrow imports and types over a broad catch-all dependency. Do not introduce a large interface for unrelated page capabilities.
- **Dependency inversion:** Keep browser interactions behind page or component methods and assertions behind verification methods. Wire page and verification dependencies in fixtures. Depend on the framework's existing Playwright `Page` and `Locator` types and focused core modules; do not add an interface for a single implementation solely to satisfy SOLID.

Shared code needs demonstrated reuse or a clear invariant. Do not move business-specific behavior into a generic helper, and do not add indirection that makes the owning module harder to find. Keep label keys camelCase with an area prefix and locator keys camelCase with a type suffix such as `Input`, `Btn` or `Row`. Format JSON with two-space indentation and a final newline; preserve existing data grouping. Data and locator discovery rules belong to their owning skills.

## Review before handoff

Check the changed path from feature to fixture and implementation: one owner per behavior, no duplicate business logic, no case-specific branching in shared code, no unused injected dependencies, and no changed assertion or guard. Run `npm run check`, list and execute selected cases as required by `planner-workflow`, and include existing consumers when shared code changes. Record any refactor as a decision in the run state.
