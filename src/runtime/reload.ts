export const PISTOL_MAGAZINE_CAPACITY = 6;
export const PISTOL_RELOAD_DURATION_SECONDS = 1.579;
export const PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS = 0.5;

export type PistolMagazineState = {
	roundsInMagazine: number;
	isReloading: boolean;
	reloadSecondsRemaining: number;
	postReloadCooldownSecondsRemaining: number;
};

export function createInitialPistolMagazineState(): PistolMagazineState {
	return {
		roundsInMagazine: PISTOL_MAGAZINE_CAPACITY,
		isReloading: false,
		reloadSecondsRemaining: 0,
		postReloadCooldownSecondsRemaining: 0,
	};
}

export function canFirePistol(state: PistolMagazineState): boolean {
	return (
		!state.isReloading &&
		state.postReloadCooldownSecondsRemaining <= 0 &&
		state.roundsInMagazine > 0
	);
}

function startReload(state: PistolMagazineState): PistolMagazineState {
	return {
		...state,
		isReloading: true,
		reloadSecondsRemaining: PISTOL_RELOAD_DURATION_SECONDS,
	};
}

export function consumePistolRounds(
	state: PistolMagazineState,
	requestedShots: number,
): { state: PistolMagazineState; shotsFired: number; reloadStarted: boolean } {
	const safeRequested =
		Number.isFinite(requestedShots) && requestedShots > 0
			? Math.floor(requestedShots)
			: 0;

	if (
		state.isReloading ||
		state.postReloadCooldownSecondsRemaining > 0 ||
		safeRequested === 0
	) {
		return { state, shotsFired: 0, reloadStarted: false };
	}

	const shotsFired = Math.min(safeRequested, state.roundsInMagazine);
	if (shotsFired === 0) {
		return { state, shotsFired: 0, reloadStarted: false };
	}

	const roundsInMagazine = state.roundsInMagazine - shotsFired;
	const nextState: PistolMagazineState = {
		...state,
		roundsInMagazine,
	};

	if (roundsInMagazine > 0) {
		return { state: nextState, shotsFired, reloadStarted: false };
	}

	return { state: startReload(nextState), shotsFired, reloadStarted: true };
}

export function startPistolManualReload(state: PistolMagazineState): {
	state: PistolMagazineState;
	reloadStarted: boolean;
} {
	if (state.isReloading || state.roundsInMagazine >= PISTOL_MAGAZINE_CAPACITY) {
		return { state, reloadStarted: false };
	}

	return { state: startReload(state), reloadStarted: true };
}

export function advancePistolReload(
	state: PistolMagazineState,
	dt: number,
): { state: PistolMagazineState; justCompleted: boolean } {
	const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;

	if (!state.isReloading) {
		if (state.postReloadCooldownSecondsRemaining <= 0) {
			return { state, justCompleted: false };
		}
		return {
			state: {
				...state,
				postReloadCooldownSecondsRemaining: Math.max(
					0,
					state.postReloadCooldownSecondsRemaining - safeDt,
				),
			},
			justCompleted: false,
		};
	}

	const reloadSecondsRemaining = state.reloadSecondsRemaining - safeDt;

	if (reloadSecondsRemaining > 0) {
		return {
			state: { ...state, reloadSecondsRemaining },
			justCompleted: false,
		};
	}

	return {
		state: {
			roundsInMagazine: PISTOL_MAGAZINE_CAPACITY,
			isReloading: false,
			reloadSecondsRemaining: 0,
			postReloadCooldownSecondsRemaining:
				PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS,
		},
		justCompleted: true,
	};
}

export function getPistolAmmoHudText(state: PistolMagazineState): string {
	if (state.isReloading) {
		return 'RELOADING';
	}

	return `Ammo: ${state.roundsInMagazine}/${PISTOL_MAGAZINE_CAPACITY}`;
}
