---
name: feature-workflow
description: Orchestrate feature delivery by chaining specifier -> implementer -> cleaner -> hardener with explicit gates and reporting.
---

# Feature Workflow Skill

Use this skill when a user requests a new feature or a feature change.

## Orchestration contract

Run these skills in this exact order:

1. `specifier`
2. implementation-discovery questions (mandatory gate)
3. `implementer`
4. `cleaner`
5. `hardener`

Execution model defaults:

- Each phase runs in a dedicated agent (`specifier-agent` -> `implementer-agent` -> `cleaner-agent` -> `hardener-agent`).
- Every phase must emit a handoff artifact consumed by the next phase.
- Orchestration hard-stops when a phase reports `failed` or `blocked` (manual override only by explicit user instruction).

## Required execution steps

### Step 1: specification gate

- Run `specifier` on the user requirement.
- Generate acceptance scenarios in Gherkin.
- Generate a manual UI QA procedure document from approved scenarios.
- Reuse/update matching existing feature file(s) when intent already exists; create new feature files only when no suitable match exists.
- Persist approved scenarios to `src/acceptance/features/*.acceptance.feature`.
- Persist generated acceptance scaffolding to `src/acceptance/tests/generated/*.acceptance.generated.test.ts`.
- Persist generated QA procedures to `src/acceptance/qa/*.qa-procedure.md`.
- Request explicit user approval.
- **Do not proceed until approval is granted.**

### Step 2: implementation-discovery gate (before planning)

- Ask targeted implementation questions before any implementation plan is created.
- Include questions for:
	- architecture/module approach
	- UX/behavior preferences (when relevant)
	- constraints, non-goals, and trade-off priorities
- Wait for user answers or explicit "use defaults" permission.
- Persist/quote the decisions in the implementation context before moving on.

### Step 3: implementation gate

- Run `implementer` using the approved `.feature` file.
- Consume specifier handoff artifacts as implementation contract inputs.
- Ensure scenario-to-test mapping exists.
- Ensure required checkpoint entries are appended.

### Step 4: cleanup gate

- Run `cleaner` to review and reduce change risk.
- Consume implementer handoff (including changed files + verification summary).
- Ensure cleaner performs directory-structure assessment first within general code review.
- Run dependency checker during cleaner after review and before cleanup refactors.
- Apply safe refactors only (no behavior change).
- Re-run lint/tests/build after cleanup changes.

### Step 5: hardening gate

- Run `hardener` mutation workflow.
- Consume cleaner handoff (including mutation-scope inputs).
- Require full test-suite gate (`npm run test:all`) before mutation execution.
- Require branch-scoped mutation targeting based on current branch implementation changes.
- If no implementation source files changed, skip mutation execution and report the skip reason.
- If mutation score < 80%, improve tests and iterate.
- Stop as `BLOCKED` only when loop/control rules are exhausted.

## Final quality checklist

- `npm run lint`
- `npm run test:all`
- `npm run build`
- `npm run test:mutation:branch` with score >= 80% when implementation source files changed; otherwise report `SKIPPED`

## Manual QA gate

- Manual QA handoff is allowed only after hardener reports `PASS` (or `SKIPPED` with explicit skip reason and evidence).
- Do not request or run manual QA while hardener is `BLOCKED` or `FAILED`.
- After hardener passes, auto-launch the game in a new browser tab/window only when the change set includes game/runtime behavior changes.
- If the change set is non-game only (for example workflow, policy, documentation, or CI script changes), skip game launch and report the skip reason.
- Preferred command: `npm run qa:handoff`.
- If gates are already green for the current change, use `npm run dev:open` for the manual QA launch.
- During iterative development/hot-fix loops:
	- If the game is not already open, start and open it.
	- If the dev server is already running but the game is not open, open the active local URL in a browser.
	- Restart the dev server when non-HMR changes are made (for example dependency, config, or env-file updates), then reopen the game URL.

## Final report format

Include:

- Feature file path + approval status
- Scenario-to-test mapping summary
- Changed files by phase
- Mutation score by iteration
- Final status: `PASS`, `SKIPPED`, or `BLOCKED`
