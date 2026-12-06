import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
} from '../../runtime/reload';
import {
	DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS,
	PISTOL_RELOAD_ANIMATION_DURATION_MS,
	PISTOL_RELOAD_FRAME_COUNT,
} from '../../app/pistolReloadAnimation';
import { DEFAULT_PISTOL_RELOAD_SOUND_PATH } from '../../runtime/audio';

const featurePath = resolve(
	__dirname,
	'../features/pistol_reload.acceptance.feature',
);

function stateWithRounds(roundsInMagazine: number): PistolMagazineState {
	return {
		roundsInMagazine,
		isReloading: false,
		reloadSecondsRemaining: 0,
		postReloadCooldownSecondsRemaining: 0,
	};
}

describe('Feature: Pistol reload after six shots', () => {
	it('keeps the approved acceptance feature file in place', () => {
		expect(existsSync(featurePath)).toBe(true);
		const feature = readFileSync(featurePath, 'utf8');
		expect(feature).toContain('Feature: Pistol reload after six shots');
	});

	it('Scenario: Firing consumes magazine rounds', () => {
		const result = consumePistolRounds(stateWithRounds(6), 1);
		expect(result.shotsFired).toBe(1);
		expect(result.state.roundsInMagazine).toBe(5);
	});

	it('Scenario: Automatic reload starts after the sixth shot', () => {
		const result = consumePistolRounds(stateWithRounds(1), 1);
		expect(result.state.roundsInMagazine).toBe(0);
		expect(result.reloadStarted).toBe(true);
		expect(result.state.isReloading).toBe(true);
	});

	it('Scenario: Manual reload with the R key on a partial magazine', () => {
		const result = startPistolManualReload(stateWithRounds(3));
		expect(result.reloadStarted).toBe(true);
		expect(result.state.isReloading).toBe(true);
	});

	it('Scenario: Manual reload is ignored when the magazine is full', () => {
		const result = startPistolManualReload(stateWithRounds(6));
		expect(result.reloadStarted).toBe(false);
		expect(result.state.isReloading).toBe(false);
	});

	it('Scenario: Fire input is ignored while reloading', () => {
		const reloading = startPistolManualReload(stateWithRounds(3)).state;
		const result = consumePistolRounds(reloading, 1);
		expect(result.shotsFired).toBe(0);
		expect(result.state.roundsInMagazine).toBe(3);
		expect(canFirePistol(reloading)).toBe(false);
	});

	it('Scenario: Reload animation plays the pistol reload frames', () => {
		expect(PISTOL_RELOAD_FRAME_COUNT).toBe(19);
		expect(DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS).toHaveLength(19);
		DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS.forEach((path, index) => {
			expect(path).toContain(`reload_${String(index).padStart(2, '0')}`);
		});

		const soundDurationMs = Math.round(PISTOL_RELOAD_DURATION_SECONDS * 1000);
		expect(PISTOL_RELOAD_ANIMATION_DURATION_MS).toBe(soundDurationMs);
	});

	it('Scenario: Reload sound plays when a reload starts', () => {
		expect(DEFAULT_PISTOL_RELOAD_SOUND_PATH).toContain('pistol_reload.wav');
		const assetPath = resolve(
			__dirname,
			'../../assets/sounds/pistol_reload.wav',
		);
		expect(existsSync(assetPath)).toBe(true);
	});

	it('Scenario: Reload completion refills the magazine and restores firing', () => {
		const reloading = startPistolManualReload(stateWithRounds(0)).state;
		const completed = advancePistolReload(
			reloading,
			PISTOL_RELOAD_DURATION_SECONDS,
		);
		expect(completed.justCompleted).toBe(true);
		expect(completed.state.roundsInMagazine).toBe(PISTOL_MAGAZINE_CAPACITY);

		const afterCooldown = advancePistolReload(
			completed.state,
			PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS,
		);
		expect(canFirePistol(afterCooldown.state)).toBe(true);
	});

	it('Scenario: Firing is blocked for 0.5 seconds after the reload finishes', () => {
		expect(PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS).toBe(0.5);
		const reloading = startPistolManualReload(stateWithRounds(0)).state;
		const completed = advancePistolReload(
			reloading,
			PISTOL_RELOAD_DURATION_SECONDS,
		);

		const blocked = consumePistolRounds(completed.state, 1);
		expect(blocked.shotsFired).toBe(0);
		expect(canFirePistol(completed.state)).toBe(false);

		const afterCooldown = advancePistolReload(
			completed.state,
			PISTOL_POST_RELOAD_FIRE_COOLDOWN_SECONDS,
		);
		expect(canFirePistol(afterCooldown.state)).toBe(true);
		expect(consumePistolRounds(afterCooldown.state, 1).shotsFired).toBe(1);
	});

	it('Scenario: Weapon HUD shows remaining rounds', () => {
		expect(getPistolAmmoHudText(stateWithRounds(4))).toBe('Ammo: 4/6');
	});

	it('Scenario: Weapon HUD shows reloading indicator during reload', () => {
		const reloading = startPistolManualReload(stateWithRounds(2)).state;
		expect(getPistolAmmoHudText(reloading)).toBe('RELOADING');
	});

	it('Background: a full magazine starts at six rounds', () => {
		const initial = createInitialPistolMagazineState();
		expect(initial.roundsInMagazine).toBe(6);
	});
});
