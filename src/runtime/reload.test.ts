import { describe, expect, it } from 'vitest';
import {
	PISTOL_MAGAZINE_CAPACITY,
	PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS,
	PISTOL_RELOAD_DURATION_SECONDS,
	advancePistolReload,
	canFirePistol,
	consumePistolRounds,
	createInitialPistolMagazineState,
	getPistolAmmoHudText,
	startPistolManualReload,
	type PistolMagazineState,
} from './reload';

function stateWithRounds(roundsInMagazine: number): PistolMagazineState {
	return {
		roundsInMagazine,
		isReloading: false,
		reloadSecondsRemaining: 0,
		postReloadCooldownSecondsRemaining: 0,
	};
}

describe('pistol magazine state', () => {
	it('starts with a full six-round magazine and not reloading', () => {
		const state = createInitialPistolMagazineState();
		expect(state.roundsInMagazine).toBe(6);
		expect(PISTOL_MAGAZINE_CAPACITY).toBe(6);
		expect(state.isReloading).toBe(false);
		expect(canFirePistol(state)).toBe(true);
	});

	it('consumes one round per shot', () => {
		const result = consumePistolRounds(stateWithRounds(6), 1);
		expect(result.shotsFired).toBe(1);
		expect(result.state.roundsInMagazine).toBe(5);
		expect(result.reloadStarted).toBe(false);
	});

	it('starts a reload automatically when the last round is fired', () => {
		const result = consumePistolRounds(stateWithRounds(1), 1);
		expect(result.shotsFired).toBe(1);
		expect(result.state.roundsInMagazine).toBe(0);
		expect(result.reloadStarted).toBe(true);
		expect(result.state.isReloading).toBe(true);
		expect(result.state.reloadSecondsRemaining).toBe(
			PISTOL_RELOAD_DURATION_SECONDS,
		);
	});

	it('caps fired shots at remaining rounds', () => {
		const result = consumePistolRounds(stateWithRounds(2), 5);
		expect(result.shotsFired).toBe(2);
		expect(result.state.roundsInMagazine).toBe(0);
		expect(result.reloadStarted).toBe(true);
	});

	it('ignores fire input while reloading', () => {
		const reloading = startPistolManualReload(stateWithRounds(3)).state;
		const result = consumePistolRounds(reloading, 1);
		expect(result.shotsFired).toBe(0);
		expect(result.state).toBe(reloading);
		expect(canFirePistol(reloading)).toBe(false);
	});

	it('ignores non-positive or invalid shot requests', () => {
		expect(consumePistolRounds(stateWithRounds(6), 0).shotsFired).toBe(0);
		expect(consumePistolRounds(stateWithRounds(6), -2).shotsFired).toBe(0);
		expect(consumePistolRounds(stateWithRounds(6), Number.NaN).shotsFired).toBe(
			0,
		);
	});

	it('starts a manual reload on a partial magazine', () => {
		const result = startPistolManualReload(stateWithRounds(3));
		expect(result.reloadStarted).toBe(true);
		expect(result.state.isReloading).toBe(true);
	});

	it('does not start a manual reload when the magazine is full', () => {
		const result = startPistolManualReload(stateWithRounds(6));
		expect(result.reloadStarted).toBe(false);
		expect(result.state.isReloading).toBe(false);
	});

	it('does not restart a reload that is already in progress', () => {
		const reloading = startPistolManualReload(stateWithRounds(3)).state;
		const result = startPistolManualReload(reloading);
		expect(result.reloadStarted).toBe(false);
		expect(result.state).toBe(reloading);
	});

	it('counts down the reload and refills the magazine on completion', () => {
		const state = startPistolManualReload(stateWithRounds(0)).state;
		const halfway = advancePistolReload(
			state,
			PISTOL_RELOAD_DURATION_SECONDS / 2,
		);
		expect(halfway.justCompleted).toBe(false);
		expect(halfway.state.isReloading).toBe(true);

		const completed = advancePistolReload(
			halfway.state,
			PISTOL_RELOAD_DURATION_SECONDS,
		);
		expect(completed.justCompleted).toBe(true);
		expect(completed.state.roundsInMagazine).toBe(6);
		expect(completed.state.isReloading).toBe(false);
		expect(completed.state.postReloadCooldownSecondsRemaining).toBe(
			PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS,
		);
		expect(canFirePistol(completed.state)).toBe(false);
	});

	it('blocks firing during the post-reload cooldown', () => {
		const reloading = startPistolManualReload(stateWithRounds(0)).state;
		const completed = advancePistolReload(
			reloading,
			PISTOL_RELOAD_DURATION_SECONDS,
		);
		const result = consumePistolRounds(completed.state, 1);
		expect(result.shotsFired).toBe(0);
		expect(result.state).toBe(completed.state);
	});

	it('restores firing once the post-reload cooldown elapses', () => {
		const reloading = startPistolManualReload(stateWithRounds(0)).state;
		const completed = advancePistolReload(
			reloading,
			PISTOL_RELOAD_DURATION_SECONDS,
		);
		const partial = advancePistolReload(
			completed.state,
			PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS / 2,
		);
		expect(canFirePistol(partial.state)).toBe(false);

		const done = advancePistolReload(
			partial.state,
			PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS,
		);
		expect(done.justCompleted).toBe(false);
		expect(done.state.postReloadCooldownSecondsRemaining).toBe(0);
		expect(canFirePistol(done.state)).toBe(true);
		expect(consumePistolRounds(done.state, 1).shotsFired).toBe(1);
	});

	it('does not advance when not reloading or with invalid dt', () => {
		const idle = stateWithRounds(4);
		expect(advancePistolReload(idle, 1).state).toBe(idle);

		const reloading = startPistolManualReload(stateWithRounds(0)).state;
		const advanced = advancePistolReload(reloading, Number.NaN);
		expect(advanced.justCompleted).toBe(false);
		expect(advanced.state.reloadSecondsRemaining).toBe(
			PISTOL_RELOAD_DURATION_SECONDS,
		);
	});

	it('formats the ammo HUD text as rounds over capacity', () => {
		expect(getPistolAmmoHudText(stateWithRounds(4))).toBe('Ammo: 4/6');
	});

	it('indicates reloading on the ammo HUD during a reload', () => {
		const reloading = startPistolManualReload(stateWithRounds(0)).state;
		expect(getPistolAmmoHudText(reloading)).toBe('RELOADING');
	});
});
