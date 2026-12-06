import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
	DEFAULT_OIL_DRUM_COLLIDER_RADIUS,
	DEFAULT_OIL_DRUM_COLLIDER_HEIGHT,
	addDefaultOilDrumEntityToScene,
	applyOilDrumHit,
} from '../../app/oilDrumEntity';
import { resolveHorizontalMovement } from '../../fpsRuntime';

describe('Acceptance: Destroyed oil drum becomes non-interactive', () => {
	it('Destroyed oil drum keeps same movement collider after health reaches zero', () => {
		const scene = new THREE.Scene();
		const textureLoader = { load: vi.fn(() => new THREE.Texture()) };
		const added = addDefaultOilDrumEntityToScene({
			scene,
			playerStartPosition: { x: 0, y: 1.6, z: 6 },
			textureLoader,
		});
		const colliderBefore = { ...added.movementCollider };

		const hit = applyOilDrumHit({
			health: { currentHealth: 35, maxHealth: 100 },
			source: 'bullet',
			bulletDamage: 35,
			sprite: added.sprite,
			textureLoader,
		});

		expect(hit.health.currentHealth).toBe(0);
		expect(added.movementCollider).toEqual(colliderBefore);
	});

	it('Destroyed oil drum can be excluded from movement collision once non-interactive', () => {
		const collider = {
			x: 2,
			z: 2,
			radius: DEFAULT_OIL_DRUM_COLLIDER_RADIUS,
			minY: 0,
			maxY: DEFAULT_OIL_DRUM_COLLIDER_HEIGHT,
		};
		const playerStart = { x: -1, y: 1.6, z: 2 };
		const walkingRequested = { x: 2, y: 1.6, z: 2 };
		const runningRequested = { x: 2.6, y: 1.6, z: 2 };
		const jumpingRequested = { x: 2.6, y: 3.2, z: 2 };

		const walking = resolveHorizontalMovement(
			playerStart,
			walkingRequested,
			[],
			0.9,
			[],
		);
		const running = resolveHorizontalMovement(
			playerStart,
			runningRequested,
			[],
			0.9,
			[],
		);
		const jumping = resolveHorizontalMovement(
			playerStart,
			jumpingRequested,
			[],
			0.9,
			[],
		);

		expect(walking).toEqual(walkingRequested);
		expect(running).toEqual(runningRequested);
		expect(jumping).toEqual(jumpingRequested);

		const blockedWhenStillRegistered = resolveHorizontalMovement(
			playerStart,
			walkingRequested,
			[],
			0.9,
			[collider],
		);
		expect(blockedWhenStillRegistered).not.toEqual(walkingRequested);
	});

	it('Destroyed oil drum receives no additional bullet damage', () => {
		const first = applyOilDrumHit({
			health: { currentHealth: 35, maxHealth: 100 },
			source: 'bullet',
			bulletDamage: 35,
		});
		const second = applyOilDrumHit({
			health: first.health,
			source: 'bullet',
			bulletDamage: 35,
		});

		expect(first.health.currentHealth).toBe(0);
		expect(second.damageApplied).toBe(0);
		expect(second.health.currentHealth).toBe(0);
	});
});
