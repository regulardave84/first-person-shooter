import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

describe('Acceptance: Manual QA launch policy is conditional on game/runtime changes', () => {
	function readRepoWorkflowInstructions() {
		return readFileSync(
			path.join(process.cwd(), '.github/copilot-instructions.md'),
			'utf8',
		);
	}

	function readFeatureWorkflowSkill() {
		return readFileSync(
			path.join(process.cwd(), '.github/skills/feature-workflow/SKILL.md'),
			'utf8',
		);
	}

	it('Require in-game manual QA launch for game/runtime behavior changes', () => {
		const repoWorkflow = readRepoWorkflowInstructions();
		const featureWorkflowSkill = readFeatureWorkflowSkill();

		expect(repoWorkflow).toContain(
			'run manual QA handoff in-game only if the change set includes game/runtime behavior changes.',
		);
		expect(featureWorkflowSkill).toContain(
			'auto-launch the game in a new browser tab/window only when the change set includes game/runtime behavior changes.',
		);
	});

	it('Skip in-game launch for non-game-only changes', () => {
		const repoWorkflow = readRepoWorkflowInstructions();
		const featureWorkflowSkill = readFeatureWorkflowSkill();

		expect(repoWorkflow).toContain(
			'If the change set is non-game only (for example workflow, policy, documentation, or CI script changes), skip opening the game and explicitly report the skip reason.',
		);
		expect(featureWorkflowSkill).toContain(
			'If the change set is non-game only (for example workflow, policy, documentation, or CI script changes), skip game launch and report the skip reason.',
		);
	});
});
