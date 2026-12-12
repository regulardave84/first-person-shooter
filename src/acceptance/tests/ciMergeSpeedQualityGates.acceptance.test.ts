import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

describe('Acceptance: CI quality gates speed up merge readiness without reducing quality', () => {
	function readQualityGatesWorkflow() {
		return readFileSync(
			path.join(process.cwd(), '.github/workflows/quality-gates.yml'),
			'utf8',
		);
	}

	function readCoverageGateWorkflow() {
		return readFileSync(
			path.join(process.cwd(), '.github/workflows/coverage-gate.yml'),
			'utf8',
		);
	}

	it('Skip branch mutation gate when no implementation files changed', () => {
		const qualityWorkflow = readQualityGatesWorkflow();

		expect(qualityWorkflow).toContain(
			"name: Mutation gate skipped for non-implementation changes",
		);
		expect(qualityWorkflow).toContain(
			"needs.change-impact.outputs.implementation_changed != 'true'",
		);
	});

	it('Reuse prior branch mutation pass metadata across pull request runs', () => {
		const qualityWorkflow = readQualityGatesWorkflow();

		expect(qualityWorkflow).toContain('name: Restore branch mutation pass cache');
		expect(qualityWorkflow).toContain('reports/hardener/BRANCH_MUTATION_PASS_CACHE.json');
		expect(qualityWorkflow).toContain('branch-mutation-pass-cache-${{ github.event.pull_request.head.ref }}');
	});

	it('Skip coverage gate on pull requests with no implementation changes', () => {
		const coverageWorkflow = readCoverageGateWorkflow();

		expect(coverageWorkflow).toContain('name: Determine whether coverage must run');
		expect(coverageWorkflow).toContain('context.eventName !== \'pull_request\'');
		expect(coverageWorkflow).toContain(
			"Skipping coverage gate on this PR because no implementation source files changed.",
		);
		expect(coverageWorkflow).toContain('name: Coverage gate already satisfied by change scope');
	});
});
