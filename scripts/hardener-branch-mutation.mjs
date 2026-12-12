import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const STRYKER_CONFIG_PATH = path.join(ROOT, 'stryker.conf.json');
const SCOPED_CONFIG_PATH = path.join(ROOT, '.stryker-branch.conf.json');
const REPORT_DIR = path.join(ROOT, 'reports', 'hardener');
const REPORT_PATH = path.join(REPORT_DIR, 'MUTATION_SCOPE_REPORT.md');
const CACHE_PATH = path.join(REPORT_DIR, 'BRANCH_MUTATION_PASS_CACHE.json');
const CACHE_SCHEMA_VERSION = 1;
const FULL_TEST_SUITE_COMMAND = ['run', 'test:all'];
const VITEST_CONFIG_PATH = 'vitest.config.ts';
const HARDENER_MUTATION_MINIMUM_SCORE = 80;

const IMPLEMENTATION_SOURCE_PATTERN = /^src\/.*\.ts$/;
const IGNORED_SOURCE_PATTERNS = [
	/\.test\.ts$/,
	/\.acceptance\.test\.ts$/,
	/\.acceptance\.generated\.test\.ts$/,
];

function runGit(args) {
	return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function getCurrentBranch() {
	return runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
}

function getHeadSha() {
	return runGit(['rev-parse', 'HEAD']);
}

function normalizePath(filePath) {
	return filePath.replace(/\\/g, '/');
}

function uniqueSorted(values) {
	return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function quoteShellArg(value) {
	return `'${value.replace(/'/g, `'"'"'`)}'`;
}

function buildRelatedMutationTestCommand(mutateTargets) {
	const quotedTargets = mutateTargets.map(quoteShellArg).join(' ');
	return `npx vitest related -c ${quoteShellArg(VITEST_CONFIG_PATH)} ${quotedTargets}`;
}

function isImplementationSourceFile(filePath) {
	const normalized = normalizePath(filePath);
	if (!IMPLEMENTATION_SOURCE_PATTERN.test(normalized)) {
		return false;
	}

	return !IGNORED_SOURCE_PATTERNS.some((pattern) => pattern.test(normalized));
}

function detectBaseBranch() {
	const explicitBase = process.env.HARDENER_BASE_BRANCH;
	if (explicitBase) {
		return explicitBase;
	}

	const candidates = ['origin/main', 'main'];
	for (const candidate of candidates) {
		try {
			runGit(['rev-parse', '--verify', candidate]);
			return candidate;
		} catch {
			// Continue searching.
		}
	}

	throw new Error(
		'Unable to determine base branch. Set HARDENER_BASE_BRANCH environment variable.',
	);
}

function getChangedFiles(baseBranch) {
	const baseOutput = runGit([
		'diff',
		'--name-only',
		'--diff-filter=ACMRTUXB',
		`${baseBranch}...HEAD`,
	]);
	const stagedOutput = runGit(['diff', '--name-only', '--cached']);
	const unstagedOutput = runGit(['diff', '--name-only']);
	const untrackedOutput = runGit([
		'ls-files',
		'--others',
		'--exclude-standard',
	]);

	const mergedOutput = [
		baseOutput,
		stagedOutput,
		unstagedOutput,
		untrackedOutput,
	]
		.filter(Boolean)
		.join('\n');

	if (!mergedOutput) {
		return [];
	}

	return uniqueSorted(
		mergedOutput
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean)
			.map(normalizePath),
	);
}

function getChangedFilesBetween(fromRef, toRef) {
	const output = runGit([
		'diff',
		'--name-only',
		'--diff-filter=ACMRTUXB',
		`${fromRef}..${toRef}`,
	]);

	if (!output) {
		return [];
	}

	return uniqueSorted(
		output
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean)
			.map(normalizePath),
	);
}

function isAncestorCommit(ancestorRef, descendantRef) {
	try {
		execFileSync('git', ['merge-base', '--is-ancestor', ancestorRef, descendantRef], {
			stdio: 'ignore',
		});
		return true;
	} catch {
		return false;
	}
}

function buildScope(baseBranch, changedFiles) {
	const changedFilesConsidered = uniqueSorted(changedFiles);
	const mutateTargets = changedFilesConsidered.filter(
		isImplementationSourceFile,
	);

	if (mutateTargets.length === 0) {
		return {
			status: 'skipped',
			baseBranch,
			changedFilesConsidered,
			mutateTargets,
			reason:
				'No changed implementation source files under src were found. Mutation testing was skipped.',
		};
	}

	return {
		status: 'ready',
		baseBranch,
		changedFilesConsidered,
		mutateTargets,
	};
}

function logScope(scope) {
	console.log(`Mutation scope status: ${scope.status}`);
	console.log(`Base branch: ${scope.baseBranch}`);
	console.log(
		`Changed files considered: ${scope.changedFilesConsidered.join(', ') || '(none)'}`,
	);
	console.log(`Mutate targets: ${scope.mutateTargets.join(', ') || '(none)'}`);
	if (scope.reason) {
		console.log(`Reason: ${scope.reason}`);
	}
}

function writeScopeReportWithGate(
	scope,
	{
		testSuiteStatus,
		testSuiteCommand,
		testSuiteFailureReason,
		mutationExecutionStatus,
		mutationExecutionReason,
		blockReason,
	} = {},
) {
	const lines = [
		'# Mutation Scope Report',
		'',
		`- Status: ${scope.status.toUpperCase()}`,
		`- Base branch: ${scope.baseBranch}`,
		`- Changed files considered: ${scope.changedFilesConsidered.length}`,
		`- Mutate targets: ${scope.mutateTargets.length}`,
		`- Full test suite gate: ${(testSuiteStatus ?? 'not-run').toUpperCase()}`,
		'',
		'## Full test suite gate',
		'',
		`- Command: ${testSuiteCommand ?? `npm ${FULL_TEST_SUITE_COMMAND.join(' ')}`}`,
		`- Status: ${(testSuiteStatus ?? 'not-run').toUpperCase()}`,
		...(testSuiteFailureReason
			? [`- Failure reason: ${testSuiteFailureReason}`]
			: []),
		`- Mutation execution: ${(mutationExecutionStatus ?? 'not-run').toUpperCase()}`,
		...(mutationExecutionReason
			? [`- Mutation execution reason: ${mutationExecutionReason}`]
			: []),
		'',
		'## Changed files considered',
		'',
		...(scope.changedFilesConsidered.length > 0
			? scope.changedFilesConsidered.map((file) => `- ${file}`)
			: ['- (none)']),
		'',
		'## Mutate targets',
		'',
		...(scope.mutateTargets.length > 0
			? scope.mutateTargets.map((file) => `- ${file}`)
			: ['- (none)']),
	];

	const effectiveBlockReason = blockReason ?? scope.reason;
	if (effectiveBlockReason) {
		lines.push('', '## Block reason', '', `- ${effectiveBlockReason}`);
	}

	mkdirSync(REPORT_DIR, { recursive: true });
	writeFileSync(REPORT_PATH, `${lines.join('\n')}\n`, 'utf8');
	console.log(
		`Mutation scope report written: ${path.relative(ROOT, REPORT_PATH)}`,
	);
}

function readMutationPassCache() {
	if (!existsSync(CACHE_PATH)) {
		return undefined;
	}

	try {
		const parsed = JSON.parse(readFileSync(CACHE_PATH, 'utf8'));
		if (parsed && typeof parsed === 'object') {
			return parsed;
		}
	} catch {
		return undefined;
	}

	return undefined;
}

function writeMutationPassCache(cacheRecord) {
	mkdirSync(REPORT_DIR, { recursive: true });
	writeFileSync(CACHE_PATH, `${JSON.stringify(cacheRecord, null, 2)}\n`, 'utf8');
	console.log(`Mutation pass cache written: ${path.relative(ROOT, CACHE_PATH)}`);
}

function evaluateMutationPassReuse({
	currentBranch,
	baseBranch,
	currentHeadSha,
}) {
	const cached = readMutationPassCache();
	if (!cached) {
		return {
			canReuse: false,
			reason:
				'No previous passing branch mutation metadata was found. Mutation run is required.',
		};
	}

	if (cached.schemaVersion !== CACHE_SCHEMA_VERSION) {
		return {
			canReuse: false,
			reason:
				'Previous mutation metadata schema is outdated. Mutation run is required.',
		};
	}

	if (cached.branch !== currentBranch) {
		return {
			canReuse: false,
			reason:
				'Previous passing mutation metadata belongs to a different branch. Mutation run is required.',
		};
	}

	if (cached.baseBranch !== baseBranch) {
		return {
			canReuse: false,
			reason:
				'Previous passing mutation metadata targets a different base branch. Mutation run is required.',
		};
	}

	if (!cached.metTarget) {
		return {
			canReuse: false,
			reason:
				'Previous mutation metadata does not confirm the mutation target was met. Mutation run is required.',
		};
	}

	if ((cached.requiredScore ?? 0) < HARDENER_MUTATION_MINIMUM_SCORE) {
		return {
			canReuse: false,
			reason:
				'Previous mutation metadata was recorded with a weaker threshold than policy requires. Mutation run is required.',
		};
	}

	if (!cached.headSha || !isAncestorCommit(cached.headSha, currentHeadSha)) {
		return {
			canReuse: false,
			reason:
				'Previous passing mutation commit is not an ancestor of the current commit. Mutation run is required.',
		};
	}

	const changedSincePass = getChangedFilesBetween(cached.headSha, currentHeadSha);
	const implementationChangesSincePass = changedSincePass.filter(
		isImplementationSourceFile,
	);

	if (implementationChangesSincePass.length > 0) {
		return {
			canReuse: false,
			reason: `Implementation files changed since the last passing mutation run: ${implementationChangesSincePass.join(', ')}. Mutation run is required.`,
		};
	}

	return {
		canReuse: true,
		reason:
			'Previous branch mutation run met the target and no implementation files changed since then. Reusing the prior pass.',
	};
}

function runFullTestSuite() {
	const commandText = `npm ${FULL_TEST_SUITE_COMMAND.join(' ')}`;
	console.log(`Running full test suite gate: ${commandText}`);

	try {
		execFileSync('npm', FULL_TEST_SUITE_COMMAND, {
			stdio: 'inherit',
		});
		return {
			passed: true,
			command: commandText,
		};
	} catch (error) {
		const failureReason =
			error instanceof Error ? error.message : 'Full test suite failed.';
		return {
			passed: false,
			command: commandText,
			failureReason,
		};
	}
}

function main() {
	const currentBranch = getCurrentBranch();
	const currentHeadSha = getHeadSha();
	const baseBranch = detectBaseBranch();
	const changedFiles = getChangedFiles(baseBranch);
	const scope = buildScope(baseBranch, changedFiles);

	logScope(scope);

	if (scope.status !== 'ready') {
		writeScopeReportWithGate(scope, {
			testSuiteStatus: 'skipped',
			testSuiteCommand: `npm ${FULL_TEST_SUITE_COMMAND.join(' ')}`,
			mutationExecutionStatus: 'skipped',
			mutationExecutionReason: scope.reason,
			blockReason: scope.reason,
		});
		return;
	}

	const reuseDecision = evaluateMutationPassReuse({
		currentBranch,
		baseBranch,
		currentHeadSha,
	});

	if (reuseDecision.canReuse) {
		console.log(reuseDecision.reason);
		writeScopeReportWithGate(scope, {
			testSuiteStatus: 'skipped',
			testSuiteCommand: `npm ${FULL_TEST_SUITE_COMMAND.join(' ')}`,
			mutationExecutionStatus: 'reused-pass',
			mutationExecutionReason: reuseDecision.reason,
		});
		return;
	}

	console.log(reuseDecision.reason);

	const testGate = runFullTestSuite();

	if (!testGate.passed) {
		const blockReason =
			'Mutation testing is blocked because the full test suite failed. Run npm run test:all and fix failing tests before mutation testing.';

		console.error(blockReason);
		writeScopeReportWithGate(scope, {
			testSuiteStatus: 'failed',
			testSuiteCommand: testGate.command,
			testSuiteFailureReason: testGate.failureReason,
			mutationExecutionStatus: 'blocked',
			mutationExecutionReason: blockReason,
			blockReason,
		});
		process.exitCode = 1;
		return;
	}

	const baseConfig = JSON.parse(readFileSync(STRYKER_CONFIG_PATH, 'utf8'));
	const mutationTestCommand = buildRelatedMutationTestCommand(
		scope.mutateTargets,
	);
	const requiredScore = Math.max(
		Number(baseConfig?.thresholds?.break ?? 0),
		HARDENER_MUTATION_MINIMUM_SCORE,
	);
	const scopedConfig = {
		...baseConfig,
		mutate: scope.mutateTargets,
		thresholds: {
			...(baseConfig.thresholds ?? {}),
			break: requiredScore,
		},
		commandRunner: {
			...(baseConfig.commandRunner ?? {}),
			command: mutationTestCommand,
		},
	};

	writeFileSync(
		SCOPED_CONFIG_PATH,
		`${JSON.stringify(scopedConfig, null, 2)}\n`,
	);
	console.log(
		`Running mutation tests with scoped config: ${path.relative(ROOT, SCOPED_CONFIG_PATH)}`,
	);
	console.log(`Mutation test command: ${mutationTestCommand}`);
	console.log(`Mutation score threshold (break): ${requiredScore}`);

	execFileSync('npx', ['stryker', 'run', SCOPED_CONFIG_PATH], {
		stdio: 'inherit',
	});

	writeMutationPassCache({
		schemaVersion: CACHE_SCHEMA_VERSION,
		branch: currentBranch,
		baseBranch,
		headSha: currentHeadSha,
		requiredScore,
		metTarget: true,
		mutateTargets: scope.mutateTargets,
		recordedAt: new Date().toISOString(),
	});

	writeScopeReportWithGate(scope, {
		testSuiteStatus: 'passed',
		testSuiteCommand: testGate.command,
		mutationExecutionStatus: 'passed',
		mutationExecutionReason:
			'Mutation run completed successfully and branch pass metadata was recorded for future reuse.',
	});
}

main();
