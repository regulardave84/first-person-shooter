const IMPLEMENTATION_SOURCE_PATTERN = /^src\/.*\.ts$/;

const IGNORED_SOURCE_PATTERNS = [
	/\.test\.ts$/,
	/\.acceptance\.test\.ts$/,
	/\.acceptance\.generated\.test\.ts$/,
];

export type MutationScopeStatus = 'ready' | 'blocked' | 'skipped';

export type MutationScopeReport = {
	status: MutationScopeStatus;
	baseBranch: string;
	changedFilesConsidered: string[];
	mutateTargets: string[];
	reason?: string;
};

export const HARDENER_FULL_TEST_SUITE_COMMAND = 'npm run test:all';
export const HARDENER_MUTATION_MINIMUM_SCORE = 80;

export type MutationPassCacheRecord = {
	branch: string;
	baseBranch: string;
	requiredScore: number;
	metTarget: boolean;
	changedFilesSincePass: string[];
};

export type MutationPassReuseDecision = {
	status: 'reuse' | 'rerun';
	reason: string;
};

export type MutationExecutionGate = {
	status: MutationScopeStatus;
	shouldRunMutation: boolean;
	reason?: string;
	fullTestSuiteCommand: string;
};

function normalizePath(filePath: string): string {
	return filePath.replace(/\\/g, '/');
}

function uniqueSorted(values: string[]): string[] {
	return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function isImplementationSourceFile(filePath: string): boolean {
	const normalized = normalizePath(filePath);
	if (!IMPLEMENTATION_SOURCE_PATTERN.test(normalized)) {
		return false;
	}

	return !IGNORED_SOURCE_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function buildMutationScope(params: {
	baseBranch: string;
	changedFiles: string[];
}): MutationScopeReport {
	const changedFilesConsidered = uniqueSorted(
		params.changedFiles.map(normalizePath),
	);
	const mutateTargets = changedFilesConsidered.filter(
		isImplementationSourceFile,
	);

	if (mutateTargets.length === 0) {
		return {
			status: 'skipped',
			baseBranch: params.baseBranch,
			changedFilesConsidered,
			mutateTargets,
			reason:
				'No changed implementation source files under src were found. Mutation testing was skipped.',
		};
	}

	return {
		status: 'ready',
		baseBranch: params.baseBranch,
		changedFilesConsidered,
		mutateTargets,
	};
}

export function applyMutationTargetsToConfig<T extends Record<string, unknown>>(
	strykerConfig: T,
	mutateTargets: string[],
): T {
	return {
		...strykerConfig,
		mutate: uniqueSorted(mutateTargets),
	};
}

export function createMutationScopeSummary(
	report: MutationScopeReport,
): string {
	const changed =
		report.changedFilesConsidered.length > 0
			? report.changedFilesConsidered.join(', ')
			: '(none)';
	const targets =
		report.mutateTargets.length > 0
			? report.mutateTargets.join(', ')
			: '(none)';

	const reason = report.reason ? `\nReason: ${report.reason}` : '';
	return (
		[
			`Mutation scope status: ${report.status}`,
			`Base branch: ${report.baseBranch}`,
			`Changed files considered: ${changed}`,
			`Mutate targets: ${targets}`,
		].join('\n') + reason
	);
}

export function evaluateMutationExecutionGate(params: {
	scope: MutationScopeReport;
	fullTestSuitePassed: boolean;
}): MutationExecutionGate {
	if (!params.fullTestSuitePassed) {
		return {
			status: 'blocked',
			shouldRunMutation: false,
			reason:
				'Mutation testing is blocked because the full test suite failed. Run npm run test:all and fix failing tests before mutation testing.',
			fullTestSuiteCommand: HARDENER_FULL_TEST_SUITE_COMMAND,
		};
	}

	if (params.scope.status === 'blocked') {
		return {
			status: 'blocked',
			shouldRunMutation: false,
			reason: params.scope.reason,
			fullTestSuiteCommand: HARDENER_FULL_TEST_SUITE_COMMAND,
		};
	}

	if (params.scope.status === 'skipped') {
		return {
			status: 'skipped',
			shouldRunMutation: false,
			reason: params.scope.reason,
			fullTestSuiteCommand: HARDENER_FULL_TEST_SUITE_COMMAND,
		};
	}

	return {
		status: 'ready',
		shouldRunMutation: true,
		fullTestSuiteCommand: HARDENER_FULL_TEST_SUITE_COMMAND,
	};
}

export function evaluateMutationPassReuse(params: {
	currentBranch: string;
	baseBranch: string;
	cachedPass?: MutationPassCacheRecord;
}): MutationPassReuseDecision {
	const cachedPass = params.cachedPass;
	if (!cachedPass) {
		return {
			status: 'rerun',
			reason:
				'No previous passing branch mutation metadata was found. Mutation run is required.',
		};
	}

	if (cachedPass.branch !== params.currentBranch) {
		return {
			status: 'rerun',
			reason:
				'Previous passing mutation metadata belongs to a different branch. Mutation run is required.',
		};
	}

	if (cachedPass.baseBranch !== params.baseBranch) {
		return {
			status: 'rerun',
			reason:
				'Previous passing mutation metadata targets a different base branch. Mutation run is required.',
		};
	}

	if (!cachedPass.metTarget) {
		return {
			status: 'rerun',
			reason:
				'Previous mutation metadata does not confirm the mutation target was met. Mutation run is required.',
		};
	}

	if (cachedPass.requiredScore < HARDENER_MUTATION_MINIMUM_SCORE) {
		return {
			status: 'rerun',
			reason:
				'Previous mutation metadata was recorded with a weaker threshold than policy requires. Mutation run is required.',
		};
	}

	const implementationChangesSincePass = uniqueSorted(
		cachedPass.changedFilesSincePass.filter(isImplementationSourceFile),
	);

	if (implementationChangesSincePass.length > 0) {
		return {
			status: 'rerun',
			reason: `Implementation files changed since the last passing mutation run: ${implementationChangesSincePass.join(', ')}. Mutation run is required.`,
		};
	}

	return {
		status: 'reuse',
		reason:
			'Previous branch mutation run met the target and no implementation files changed since then. Reusing the prior pass.',
	};
}
