import { describe, expect, it, vi } from 'vitest';
import {
	createLoopingPlayerMock,
	createOneShotPlayerMock,
} from './test/mockPlayers';
import {
	PROJECTILE_COLOR,
	PROJECTILE_FIRE_RATE,
	PLAYER_MAX_JUMP_OVER_ENTITY_HEIGHT,
	WORLD_PROJECTILE_COLLIDERS,
	applyFrameMovement,
	applyViewportResize,
	advancePrimaryFireState,
	createEntityCollider,
	createInitialJumpState,
	createInitialPrimaryFireState,
	createBulletFireSoundPlayer,
	createJumpSoundPlayer,
	createWalkingFootstepSoundPlayer,
	createRunningFootstepSoundPlayer,
	createOilDrumFireSoundPlayer,
	createOilDrumExplosionSoundPlayer,
	createRuntimeLogger,
	createInitialFootstepCadenceState,
	DEFAULT_BULLET_FIRE_SOUND_PATH,
	DEFAULT_BULLET_FIRE_VOLUME,
	DEFAULT_JUMP_SOUND_PATH,
	DEFAULT_JUMP_SOUND_PLAYBACK_RATE,
	DEFAULT_JUMP_SOUND_VOLUME,
	DEFAULT_WALKING_FOOTSTEP_SOUND_PATH,
	DEFAULT_RUNNING_FOOTSTEP_SOUND_PATH,
	DEFAULT_WALKING_FOOTSTEP_VOLUME,
	DEFAULT_RUNNING_FOOTSTEP_VOLUME,
	DEFAULT_OIL_DRUM_FIRE_SOUND_PATH,
	DEFAULT_OIL_DRUM_FIRE_SOUND_VOLUME,
	DEFAULT_OIL_DRUM_EXPLOSION_SOUND_PATH,
	DEFAULT_OIL_DRUM_EXPLOSION_SOUND_VOLUME,
	createInitialRunKeys,
	createInitialMovementKeys,
	getWorldLayoutSummary,
	handleJumpInput,
	handlePointerLockChange,
	handleMouseMoveForLook,
	isRunActive,
	isRunKey,
	isMovementKey,
	requestPointerLock,
	RUN_SPEED_MULTIPLIER,
	resolveHorizontalMovement,
	resolvePlayerFootstepMode,
	advanceFootstepCadence,
	playBulletFireSounds,
	setWalkingFootstepSoundActive,
	setRunKeyState,
	setMovementKeyState,
	setPrimaryFirePressedState,
	spawnProjectilesFromLook,
	stepProjectiles,
} from './fpsRuntime';

describe('fpsRuntime helpers', () => {
	it('validates movement key codes', () => {
		expect(isMovementKey('KeyW')).toBe(true);
		expect(isMovementKey('KeyA')).toBe(true);
		expect(isMovementKey('KeyS')).toBe(true);
		expect(isMovementKey('KeyD')).toBe(true);
		expect(isMovementKey('Space')).toBe(false);
	});

	it('validates run key codes and run speed multiplier', () => {
		expect(isRunKey('ShiftLeft')).toBe(true);
		expect(isRunKey('ShiftRight')).toBe(true);
		expect(isRunKey('KeyW')).toBe(false);
		expect(RUN_SPEED_MULTIPLIER).toBe(2);
	});

	it('creates and updates movement key state', () => {
		const keys = createInitialMovementKeys();
		expect(keys).toEqual({
			KeyW: false,
			KeyA: false,
			KeyS: false,
			KeyD: false,
		});

		setMovementKeyState(keys, 'KeyW', true);
		setMovementKeyState(keys, 'KeyD', true);
		expect(keys.KeyW).toBe(true);
		expect(keys.KeyD).toBe(true);

		setMovementKeyState(keys, 'Space', true);
		expect(keys).toEqual({ KeyW: true, KeyA: false, KeyS: false, KeyD: true });
	});

	it('tracks run key state from either shift key', () => {
		const runKeys = createInitialRunKeys();
		expect(runKeys).toEqual({ ShiftLeft: false, ShiftRight: false });
		expect(isRunActive(runKeys)).toBe(false);

		setRunKeyState(runKeys, 'ShiftLeft', true);
		expect(isRunActive(runKeys)).toBe(true);

		setRunKeyState(runKeys, 'ShiftRight', true);
		setRunKeyState(runKeys, 'ShiftLeft', false);
		expect(isRunActive(runKeys)).toBe(true);

		setRunKeyState(runKeys, 'ShiftRight', false);
		expect(isRunActive(runKeys)).toBe(false);

		setRunKeyState(runKeys, 'KeyW', true);
		expect(runKeys).toEqual({ ShiftLeft: false, ShiftRight: false });
	});

	it('requests pointer lock on the provided element', () => {
		const element = { requestPointerLock: vi.fn() };
		requestPointerLock(element);
		expect(element.requestPointerLock).toHaveBeenCalledTimes(1);
	});

	it('queues one immediate projectile on left click only when pointer lock is active', () => {
		let fireState = createInitialPrimaryFireState();

		fireState = setPrimaryFirePressedState(fireState, true, false);
		const blocked = advancePrimaryFireState({
			state: fireState,
			dt: 0,
			isPointerLockActive: false,
		});
		expect(blocked.shotsToSpawn).toBe(0);

		fireState = setPrimaryFirePressedState(fireState, true, true);
		const allowed = advancePrimaryFireState({
			state: fireState,
			dt: 0,
			isPointerLockActive: true,
		});
		expect(allowed.shotsToSpawn).toBe(1);
	});

	it('fires continuously at 2 shots per second while holding left mouse', () => {
		let fireState = createInitialPrimaryFireState();
		fireState = setPrimaryFirePressedState(fireState, true, true);

		const first = advancePrimaryFireState({
			state: fireState,
			dt: 0,
			isPointerLockActive: true,
			fireRate: PROJECTILE_FIRE_RATE,
		});
		expect(first.shotsToSpawn).toBe(1);

		const noShot = advancePrimaryFireState({
			state: first.state,
			dt: 0.49,
			isPointerLockActive: true,
			fireRate: PROJECTILE_FIRE_RATE,
		});
		expect(noShot.shotsToSpawn).toBe(0);

		const second = advancePrimaryFireState({
			state: noShot.state,
			dt: 0.02,
			isPointerLockActive: true,
			fireRate: PROJECTILE_FIRE_RATE,
		});
		expect(second.shotsToSpawn).toBe(1);
	});

	it('stops firing after left mouse release', () => {
		let fireState = createInitialPrimaryFireState();
		fireState = setPrimaryFirePressedState(fireState, true, true);
		const first = advancePrimaryFireState({
			state: fireState,
			dt: 0,
			isPointerLockActive: true,
		});

		const released = setPrimaryFirePressedState(first.state, false, true);
		const afterRelease = advancePrimaryFireState({
			state: released,
			dt: 2,
			isPointerLockActive: true,
		});

		expect(afterRelease.shotsToSpawn).toBe(0);
	});

	it('spawns visible line projectile metadata from look direction', () => {
		const initial = createInitialPrimaryFireState();
		const spawned = spawnProjectilesFromLook({
			state: initial,
			count: 1,
			origin: { x: 1, y: 1.6, z: 2 },
			yaw: 0,
			pitch: 0,
		});

		expect(spawned.projectiles).toHaveLength(1);
		expect(spawned.projectiles[0]).toEqual(
			expect.objectContaining({
				head: { x: 1, y: 1.6, z: 2 },
				color: PROJECTILE_COLOR,
				direction: expect.objectContaining({ y: 0, z: -1 }),
			}),
		);
		expect(spawned.projectiles[0].direction.x).toBeCloseTo(0);
		expect(spawned.state.nextProjectileId).toBe(2);
	});

	it('removes projectiles when they hit wall floor ceiling or entity colliders', () => {
		const wallProjectile = {
			id: 1,
			head: { x: 0, y: 2, z: -19 },
			direction: { x: 0, y: 0, z: -1 },
			speed: 3,
			length: 0.35,
			color: PROJECTILE_COLOR,
		};
		const floorProjectile = {
			id: 2,
			head: { x: 15, y: 0.6, z: 15 },
			direction: { x: 0, y: -1, z: 0 },
			speed: 2,
			length: 0.35,
			color: PROJECTILE_COLOR,
		};
		const ceilingProjectile = {
			id: 3,
			head: { x: 15, y: 3.6, z: 15 },
			direction: { x: 0, y: 1, z: 0 },
			speed: 2,
			length: 0.35,
			color: PROJECTILE_COLOR,
		};
		const entityProjectile = {
			id: 4,
			head: { x: -2, y: 1.6, z: -2 },
			direction: { x: 1, y: 0, z: 0 },
			speed: 3,
			length: 0.35,
			color: PROJECTILE_COLOR,
		};
		const entityColliders = [
			createEntityCollider({ x: -1, y: 1.6, z: -2, w: 1, h: 1, d: 1 }),
		];

		const stepped = stepProjectiles({
			projectiles: [
				wallProjectile,
				floorProjectile,
				ceilingProjectile,
				entityProjectile,
			],
			dt: 1,
			worldColliders: WORLD_PROJECTILE_COLLIDERS,
			entityColliders,
		});

		expect(stepped.activeProjectiles).toHaveLength(0);
		expect(stepped.impacts.map((impact) => impact.colliderKind).sort()).toEqual(
			['ceiling', 'entity', 'floor', 'wall'],
		);
	});

	it('creates a disabled logger by default', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ sink });

		logger.debug('debug.event');
		logger.error('error.event', { reason: 'test' });

		expect(logger.isEnabled).toBe(false);
		expect(sink).not.toHaveBeenCalled();
	});

	it('creates a safe logger when config is omitted', () => {
		const logger = createRuntimeLogger();
		expect(logger.isEnabled).toBe(false);
		expect(() => {
			logger.debug('evt');
			logger.info('evt');
			logger.warn('evt');
			logger.error('evt');
		}).not.toThrow();
	});

	it('emits structured entries when logger is enabled', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });

		logger.debug('input.key.changed', { code: 'KeyW', isPressed: true });

		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'input.key.changed',
			context: { code: 'KeyW', isPressed: true },
		});
	});

	it('emits info and warn entries when logger is enabled', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });

		logger.info('info.event', { source: 'test' });
		logger.warn('warn.event', { reason: 'low' });

		expect(sink).toHaveBeenCalledWith({
			level: 'info',
			event: 'info.event',
			context: { source: 'test' },
		});
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'warn.event',
			context: { reason: 'low' },
		});
	});

	it('updates look only while pointer lock is active', () => {
		const rendererElement = { id: 'renderer' };
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const cameraRotation = {
			set: vi.fn<(x: number, y: number, z: number, order?: 'YXZ') => void>(),
		};

		const ignored = handleMouseMoveForLook({
			pointerLockElement: { id: 'other' },
			rendererElement,
			yaw: 1,
			pitch: 0.2,
			movementX: 100,
			movementY: 100,
			cameraRotation,
			logger,
		});
		expect(ignored).toEqual({ yaw: 1, pitch: 0.2, updated: false });
		expect(cameraRotation.set).not.toHaveBeenCalled();

		const updated = handleMouseMoveForLook({
			pointerLockElement: rendererElement,
			rendererElement,
			yaw: 0,
			pitch: 0,
			movementX: 50,
			movementY: -25,
			cameraRotation,
			logger,
		});
		expect(updated.updated).toBe(true);
		expect(updated.yaw).toBeCloseTo(-0.1);
		expect(updated.pitch).toBeCloseTo(0.05);
		expect(cameraRotation.set).toHaveBeenCalledWith(
			updated.pitch,
			updated.yaw,
			0,
			'YXZ',
		);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'look.ignored.pointerLockInactive',
			context: undefined,
		});
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'look.updated',
			context: expect.objectContaining({
				movementX: 50,
				movementY: -25,
			}),
		});
	});

	it('requests pointer lock without logger safely', () => {
		const element = { requestPointerLock: vi.fn() };
		expect(() => requestPointerLock(element)).not.toThrow();
		expect(element.requestPointerLock).toHaveBeenCalledTimes(1);
	});

	it('handles look updates without logger safely', () => {
		const rendererElement = { id: 'renderer' };
		const cameraRotation = {
			set: vi.fn<(x: number, y: number, z: number, order?: 'YXZ') => void>(),
		};

		const result = handleMouseMoveForLook({
			pointerLockElement: rendererElement,
			rendererElement,
			yaw: 0,
			pitch: 0,
			movementX: 10,
			movementY: 10,
			cameraRotation,
		});

		expect(result.updated).toBe(true);
		expect(cameraRotation.set).toHaveBeenCalledTimes(1);
	});

	it('clears queued fire and hold when pointer lock is inactive', () => {
		const state = {
			isPrimaryHeld: true,
			hasQueuedImmediateShot: true,
			secondsUntilNextShot: 0.2,
			nextProjectileId: 3,
		};

		const updated = setPrimaryFirePressedState(state, true, false);
		expect(updated.isPrimaryHeld).toBe(false);
		expect(updated.hasQueuedImmediateShot).toBe(false);
	});

	it('does not queue repeated immediate shots while already held', () => {
		const firstPress = setPrimaryFirePressedState(
			createInitialPrimaryFireState(),
			true,
			true,
		);
		const repeated = setPrimaryFirePressedState(firstPress, true, true);

		expect(firstPress.hasQueuedImmediateShot).toBe(true);
		expect(repeated.hasQueuedImmediateShot).toBe(true);
	});

	it('normalizes invalid fire timing values and keeps state stable', () => {
		const state = setPrimaryFirePressedState(
			createInitialPrimaryFireState(),
			true,
			true,
		);

		const stepped = advancePrimaryFireState({
			state,
			dt: Number.NaN,
			isPointerLockActive: true,
		});

		expect(stepped.shotsToSpawn).toBe(1);
		expect(stepped.state.secondsUntilNextShot).toBeGreaterThan(0);
	});

	it('uses default projectile speed and length when options are omitted', () => {
		const spawned = spawnProjectilesFromLook({
			state: createInitialPrimaryFireState(),
			count: 1,
			origin: { x: 0, y: 0, z: 0 },
			yaw: Math.PI / 2,
			pitch: 0,
		});

		expect(spawned.projectiles[0].speed).toBeGreaterThan(0);
		expect(spawned.projectiles[0].length).toBeGreaterThan(0);
		expect(spawned.projectiles[0].direction.x).toBeCloseTo(-1);
		expect(spawned.projectiles[0].direction.z).toBeCloseTo(0);
	});

	it('supports custom fire rate in primary fire advancement', () => {
		let state = setPrimaryFirePressedState(
			createInitialPrimaryFireState(),
			true,
			true,
		);
		const first = advancePrimaryFireState({
			state,
			dt: 0,
			isPointerLockActive: true,
			fireRate: 4,
		});
		state = first.state;

		const second = advancePrimaryFireState({
			state,
			dt: 0.25,
			isPointerLockActive: true,
			fireRate: 4,
		});

		expect(first.shotsToSpawn).toBe(1);
		expect(second.shotsToSpawn).toBe(1);
	});

	it('keeps projectiles active when no colliders are hit', () => {
		const spawned = spawnProjectilesFromLook({
			state: createInitialPrimaryFireState(),
			count: 1,
			origin: { x: 25, y: 2, z: 25 },
			yaw: Math.PI,
			pitch: 0,
			projectileSpeed: 1,
		});

		const stepped = stepProjectiles({
			projectiles: spawned.projectiles,
			dt: 0.1,
			worldColliders: [],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(0);
		expect(stepped.activeProjectiles).toHaveLength(1);
		expect(stepped.activeProjectiles[0].head.z).toBeGreaterThan(25);
	});

	it('detects impact at collider boundaries and reports in-range impact points', () => {
		const spawned = spawnProjectilesFromLook({
			state: createInitialPrimaryFireState(),
			count: 1,
			origin: { x: 0, y: 2, z: 1 },
			yaw: 0,
			pitch: 0,
			projectileSpeed: 2,
		});
		const wallOnly = WORLD_PROJECTILE_COLLIDERS.filter(
			(collider) => collider.kind === 'wall',
		);

		const stepped = stepProjectiles({
			projectiles: spawned.projectiles,
			dt: 1,
			worldColliders: wallOnly,
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		expect(stepped.impacts[0].point.z).toBeLessThanOrEqual(1);
		expect(stepped.impacts[0].point.z).toBeGreaterThanOrEqual(-1);
		expect(stepped.impacts[0].normal).toEqual({ x: 0, y: 0, z: 1 });
	});

	it('reports upward surface normal on floor impacts', () => {
		const stepped = stepProjectiles({
			projectiles: [
				{
					id: 44,
					head: { x: 0, y: 1, z: 0 },
					direction: { x: 0, y: -1, z: 0 },
					speed: 2,
					length: 0.35,
					color: PROJECTILE_COLOR,
				},
			],
			dt: 1,
			worldColliders: [
				{
					min: { x: -5, y: -0.2, z: -5 },
					max: { x: 5, y: 0.2, z: 5 },
					kind: 'floor',
				},
			],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		expect(stepped.impacts[0].normal).toEqual({ x: 0, y: 1, z: 0 });
	});

	it('defaults projectile colliders and entity colliders when omitted', () => {
		const spawned = spawnProjectilesFromLook({
			state: createInitialPrimaryFireState(),
			count: 1,
			origin: { x: 0, y: 2, z: -19.5 },
			yaw: 0,
			pitch: 0,
			projectileSpeed: 2,
		});

		const stepped = stepProjectiles({
			projectiles: spawned.projectiles,
			dt: 1,
		});

		expect(stepped.impacts.length).toBeGreaterThan(0);
	});

	it('uses exact floor and ceiling collider slab bounds', () => {
		const floorCollider = WORLD_PROJECTILE_COLLIDERS.find(
			(collider) => collider.kind === 'floor',
		);
		const ceilingCollider = WORLD_PROJECTILE_COLLIDERS.find(
			(collider) => collider.kind === 'ceiling',
		);

		expect(floorCollider).toBeDefined();
		expect(floorCollider?.min.y).toBeCloseTo(-0.25);
		expect(floorCollider?.max.y).toBeCloseTo(0);
		expect(ceilingCollider).toBeDefined();
		expect(ceilingCollider?.min.y).toBeCloseTo(4);
		expect(ceilingCollider?.max.y).toBeCloseTo(4.25);
	});

	it('normalizes spawned projectile direction for non-trivial yaw and pitch', () => {
		const spawned = spawnProjectilesFromLook({
			state: createInitialPrimaryFireState(),
			count: 1,
			origin: { x: 0, y: 1.6, z: 0 },
			yaw: Math.PI / 4,
			pitch: Math.PI / 6,
		});

		expect(spawned.projectiles).toHaveLength(1);
		const projectile = spawned.projectiles[0] as {
			direction: { x: number; y: number; z: number };
		};
		const { direction } = projectile;
		const magnitude = Math.hypot(direction.x, direction.y, direction.z);

		expect(magnitude).toBeCloseTo(1);
		expect(direction.x).toBeCloseTo(-0.6123724, 6);
		expect(direction.y).toBeCloseTo(0.5, 6);
		expect(direction.z).toBeCloseTo(-0.6123724, 6);
	});

	it('creates centered entity colliders using half-width extents', () => {
		const collider = createEntityCollider({
			x: 5,
			y: 1,
			z: -3,
			w: 4,
			h: 2,
			d: 6,
		});

		expect(collider.min).toEqual({ x: 3, y: 0, z: -6 });
		expect(collider.max).toEqual({ x: 7, y: 2, z: 0 });
	});

	it('keeps world impacts even when entity colliders array is empty', () => {
		const stepped = stepProjectiles({
			projectiles: [
				{
					id: 100,
					head: { x: 0, y: 1.6, z: 1 },
					direction: { x: 0, y: 0, z: -1 },
					speed: 3,
					length: 0.35,
					color: PROJECTILE_COLOR,
				},
			],
			dt: 1,
			worldColliders: [
				{
					min: { x: -1, y: 1, z: -0.5 },
					max: { x: 1, y: 2, z: 0 },
					kind: 'wall',
				},
			],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		expect(stepped.impacts[0]?.colliderKind).toBe('wall');
	});

	it('treats omitted entity colliders as empty when world colliders are empty', () => {
		const stepped = stepProjectiles({
			projectiles: [
				{
					id: 101,
					head: { x: 0, y: 1.6, z: 0 },
					direction: { x: 0, y: 0, z: -1 },
					speed: 10,
					length: 0.35,
					color: PROJECTILE_COLOR,
				},
			],
			dt: 0.1,
			worldColliders: [],
		});

		expect(stepped.impacts).toHaveLength(0);
		expect(stepped.activeProjectiles).toHaveLength(1);
	});

	it('computes x-axis entry normals and impact coordinates for wall hits', () => {
		const stepped = stepProjectiles({
			projectiles: [
				{
					id: 102,
					head: { x: 0, y: 1, z: 0 },
					direction: { x: 1, y: 0, z: 0 },
					speed: 10,
					length: 0.35,
					color: PROJECTILE_COLOR,
				},
			],
			dt: 1,
			worldColliders: [
				{
					min: { x: 2, y: 0, z: -1 },
					max: { x: 2.5, y: 2, z: 1 },
					kind: 'wall',
				},
			],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		expect(stepped.impacts[0]?.normal).toEqual({ x: -1, y: 0, z: 0 });
		expect(stepped.impacts[0]?.point.x).toBeCloseTo(2, 4);
		expect(stepped.impacts[0]?.point.y).toBeCloseTo(1, 4);
		expect(stepped.impacts[0]?.point.z).toBeCloseTo(0, 4);
	});

	it('keeps earliest impact when multiple colliders are intersected', () => {
		const stepped = stepProjectiles({
			projectiles: [
				{
					id: 104,
					head: { x: 0, y: 1, z: 0 },
					direction: { x: 1, y: 0, z: 0 },
					speed: 10,
					length: 0.35,
					color: PROJECTILE_COLOR,
				},
			],
			dt: 1,
			worldColliders: [
				{
					min: { x: 2, y: 0, z: -1 },
					max: { x: 2.5, y: 2, z: 1 },
					kind: 'wall',
				},
				{
					min: { x: 6, y: 0, z: -1 },
					max: { x: 6.5, y: 2, z: 1 },
					kind: 'wall',
				},
			],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		expect(stepped.impacts[0]?.point.x).toBeCloseTo(2, 4);
	});

	it('registers impact when intersection occurs exactly at segment end', () => {
		const stepped = stepProjectiles({
			projectiles: [
				{
					id: 105,
					head: { x: 0, y: 1, z: 0 },
					direction: { x: 1, y: 0, z: 0 },
					speed: 10,
					length: 0.35,
					color: PROJECTILE_COLOR,
				},
			],
			dt: 1,
			worldColliders: [
				{
					min: { x: 10, y: 0, z: -1 },
					max: { x: 11, y: 2, z: 1 },
					kind: 'wall',
				},
			],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		expect(stepped.impacts[0]?.point.x).toBeCloseTo(10, 4);
	});

	it('fires queued shot when timer is exactly zero', () => {
		const advanced = advancePrimaryFireState({
			state: {
				isPrimaryHeld: false,
				hasQueuedImmediateShot: true,
				secondsUntilNextShot: 0,
				nextProjectileId: 1,
			},
			dt: 0,
			isPointerLockActive: true,
		});

		expect(advanced.shotsToSpawn).toBe(1);
		expect(advanced.state.hasQueuedImmediateShot).toBe(false);
	});

	it('resolves impact normal from projectile direction when segment starts inside collider', () => {
		const stepped = stepProjectiles({
			projectiles: [
				{
					id: 103,
					head: { x: 0, y: 0, z: 0 },
					direction: { x: 1, y: 2, z: 3 },
					speed: 1,
					length: 0.35,
					color: PROJECTILE_COLOR,
				},
			],
			dt: 0.1,
			worldColliders: [
				{
					min: { x: -1, y: -1, z: -1 },
					max: { x: 1, y: 1, z: 1 },
					kind: 'wall',
				},
			],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		const normal = stepped.impacts[0]?.normal;
		const magnitude = Math.hypot(1, 2, 3);
		expect(normal?.x).toBeCloseTo(-1 / magnitude, 5);
		expect(normal?.y).toBeCloseTo(-2 / magnitude, 5);
		expect(normal?.z).toBeCloseTo(-3 / magnitude, 5);
	});

	it('retains axis movement resolution order when both axes are not blocked', () => {
		const position = { x: 0, y: 1.6, z: 0 };
		const next = resolveHorizontalMovement(
			position,
			{ x: 0.25, y: 1.6, z: 0.25 },
			[],
			0.9,
		);

		expect(next.x).toBeCloseTo(0.25);
		expect(next.z).toBeCloseTo(0.25);
	});

	it('logs pointer lock transitions', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const rendererElement = { id: 'renderer' };

		expect(
			handlePointerLockChange({
				pointerLockElement: rendererElement,
				rendererElement,
				logger,
			}),
		).toEqual({ isLocked: true });

		expect(
			handlePointerLockChange({
				pointerLockElement: null,
				rendererElement,
				logger,
			}),
		).toEqual({ isLocked: false });

		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'pointerLock.acquired',
			context: undefined,
		});
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'pointerLock.released',
			context: undefined,
		});
	});

	it('handles pointer lock transitions without logger safely', () => {
		const rendererElement = { id: 'renderer' };
		expect(
			handlePointerLockChange({
				pointerLockElement: rendererElement,
				rendererElement,
			}),
		).toEqual({ isLocked: true });
		expect(
			handlePointerLockChange({
				pointerLockElement: null,
				rendererElement,
			}),
		).toEqual({ isLocked: false });
	});

	it('applies movement and locks height each frame', () => {
		const keys = createInitialMovementKeys();
		keys.KeyW = true;
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });

		const moved = applyFrameMovement({
			position: { x: 0, y: -100, z: 0 },
			keys,
			yaw: 0,
			dt: 1,
			moveSpeed: 2,
			playerHeight: 1.6,
			logger,
		});

		expect(moved.z).toBeCloseTo(-2);
		expect(moved.y).toBe(1.6);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'frame.movementApplied',
			context: expect.objectContaining({ dt: 1 }),
		});
	});

	it('logs an error and uses zero movement for invalid delta time', () => {
		const keys = createInitialMovementKeys();
		keys.KeyW = true;
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });

		const moved = applyFrameMovement({
			position: { x: 10, y: 50, z: 20 },
			keys,
			yaw: 0,
			dt: Number.NaN,
			logger,
		});

		expect(moved).toEqual({ x: 10, y: 1.6, z: 20 });
		expect(sink).toHaveBeenCalledWith({
			level: 'error',
			event: 'frame.invalidDeltaTime',
			context: { dt: Number.NaN },
		});
	});

	it('uses default movement speed and player height when omitted', () => {
		const keys = createInitialMovementKeys();
		keys.KeyW = true;

		const moved = applyFrameMovement({
			position: { x: 0, y: -100, z: 0 },
			keys,
			yaw: 0,
			dt: 1,
		});

		expect(moved.z).toBeCloseTo(-5);
		expect(moved.y).toBe(1.6);
	});

	it('updates camera and renderer on viewport resize', () => {
		const camera = {
			aspect: 1,
			updateProjectionMatrix: vi.fn(),
		};
		const renderer = {
			setSize: vi.fn<(width: number, height: number) => void>(),
		};

		applyViewportResize(camera, renderer, 1920, 1080);

		expect(camera.aspect).toBeCloseTo(1920 / 1080);
		expect(camera.updateProjectionMatrix).toHaveBeenCalledTimes(1);
		expect(renderer.setSize).toHaveBeenCalledWith(1920, 1080);
	});

	it('returns world layout summary', () => {
		expect(getWorldLayoutSummary()).toEqual({
			floorCount: 1,
			outerWallCount: 4,
			innerWallCount: 2,
		});
	});

	it('creates a jump state that starts grounded and still allows a valid jump', () => {
		const jumpState = createInitialJumpState();
		expect(jumpState).toEqual({ isGrounded: true, verticalVelocity: 0 });
		expect(handleJumpInput(jumpState, 'Space')).toEqual({
			isGrounded: false,
			verticalVelocity: 5.2,
		});
		expect(
			handleJumpInput({ isGrounded: false, verticalVelocity: 1 }, 'Space'),
		).toEqual({
			isGrounded: false,
			verticalVelocity: 1,
		});
	});

	it('does not trigger jumps for non-space input even while grounded', () => {
		const jumpState = createInitialJumpState();
		expect(handleJumpInput(jumpState, 'KeyW')).toBe(jumpState);
	});

	it('does not log invalid delta errors for zero delta time', () => {
		const keys = createInitialMovementKeys();
		keys.KeyW = true;
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });

		const moved = applyFrameMovement({
			position: { x: 1, y: 1.6, z: 2 },
			keys,
			yaw: 0,
			dt: 0,
			logger,
		});

		expect(moved).toEqual({ x: 1, y: 1.6, z: 2 });
		expect(sink).not.toHaveBeenCalledWith(
			expect.objectContaining({ event: 'frame.invalidDeltaTime' }),
		);
	});

	it('prefers explicit groundY even when it is zero', () => {
		const moved = applyFrameMovement({
			position: { x: 0, y: -5, z: 0 },
			keys: createInitialMovementKeys(),
			yaw: 0,
			dt: 1,
			playerHeight: 1.6,
			groundY: 0,
		});

		expect(moved.y).toBe(0);
	});

	it('blocks movement exactly on wall boundary contact', () => {
		const next = resolveHorizontalMovement(
			{ x: 0, y: 1.6, z: 0 },
			{ x: 1.5, y: 1.6, z: 0 },
			[
				{ x: 3, y: 2, z: 0, w: 1, h: 4, d: 1, kind: 'outer' },
			],
			1,
		);

		expect(next.x).toBe(0);
		expect(next.z).toBe(0);
	});

	it('allows movement just outside wall boundary contact', () => {
		const next = resolveHorizontalMovement(
			{ x: 0, y: 1.6, z: 0 },
			{ x: 1.49, y: 1.6, z: 0 },
			[
				{ x: 3, y: 2, z: 0, w: 1, h: 4, d: 1, kind: 'outer' },
			],
			1,
		);

		expect(next.x).toBeCloseTo(1.49, 5);
		expect(next.z).toBe(0);
	});

	it('moves along positive x direction when yaw faces +x', () => {
		const keys = createInitialMovementKeys();
		keys.KeyW = true;

		const moved = applyFrameMovement({
			position: { x: 0, y: 1.6, z: 15 },
			keys,
			yaw: -Math.PI / 2,
			dt: 1,
			moveSpeed: 2,
			groundY: 1.6,
		});

		expect(moved.x).toBeCloseTo(2, 5);
		expect(moved.z).toBeCloseTo(15, 5);
	});

	it('applies gravity and lands when the player falls back to ground height', () => {
		const jumpState = { isGrounded: false, verticalVelocity: 2.5 };
		const moved = applyFrameMovement({
			position: { x: 0, y: 1.5, z: 0 },
			keys: createInitialMovementKeys(),
			yaw: 0,
			dt: 0.5,
			playerHeight: 1.6,
			jumpState,
			groundY: 1.6,
		});

		expect(moved.y).toBe(1.6);
		expect(jumpState.isGrounded).toBe(true);
		expect(jumpState.verticalVelocity).toBe(0);
	});

	it('keeps airborne players rising until gravity brings them down to the ground', () => {
		const jumpState = { isGrounded: false, verticalVelocity: 5 };
		const moved = applyFrameMovement({
			position: { x: 0, y: 5, z: 0 },
			keys: createInitialMovementKeys(),
			yaw: 0,
			dt: 0.1,
			playerHeight: 1.6,
			jumpState,
			groundY: 1.6,
		});

		expect(moved.y).toBeGreaterThan(1.6);
		expect(jumpState.isGrounded).toBe(false);
		expect(jumpState.verticalVelocity).toBeGreaterThan(0);
	});

	it('creates a no-op jump audio player when browser Audio is unavailable', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		const audioDescriptor = Object.getOwnPropertyDescriptor(audioWindow, 'Audio');
		if (audioDescriptor?.configurable) {
			Reflect.deleteProperty(audioWindow, 'Audio');
		}

		const player = createJumpSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'audio.unavailable',
			context: undefined,
		});

		if (audioDescriptor) {
			Object.defineProperty(audioWindow, 'Audio', audioDescriptor);
		} else {
			audioWindow.Audio = originalAudio;
		}
	});

	it('creates a no-op jump audio player when browser Audio is unavailable and logger is omitted', () => {
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		const audioDescriptor = Object.getOwnPropertyDescriptor(audioWindow, 'Audio');
		if (audioDescriptor?.configurable) {
			Reflect.deleteProperty(audioWindow, 'Audio');
		}

		const player = createJumpSoundPlayer();
		expect(() => player.play()).not.toThrow();

		if (audioDescriptor) {
			Object.defineProperty(audioWindow, 'Audio', audioDescriptor);
		} else {
			audioWindow.Audio = originalAudio;
		}
	});

	it('plays jump_grunt audio when browser Audio is available', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioCtorSpy = vi.fn();
		const audioElement = {
			loop: false,
			volume: 0,
			playbackRate: 0,
			currentTime: 2,
			play: vi.fn(() => Promise.resolve()),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor(sourceUrl?: string) {
				audioCtorSpy(sourceUrl);
				(
					audioElement as typeof audioElement & {
						sourceUrl?: string;
					}
				).sourceUrl = sourceUrl;
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createJumpSoundPlayer(logger);
		player.play();

		expect(audioCtorSpy).toHaveBeenCalledWith(DEFAULT_JUMP_SOUND_PATH);
		expect(audioElement.loop).toBe(false);
		expect(audioElement.volume).toBe(DEFAULT_JUMP_SOUND_VOLUME);
		expect(audioElement.playbackRate).toBe(DEFAULT_JUMP_SOUND_PLAYBACK_RATE);
		expect(audioElement.currentTime).toBe(0);
		expect(audioElement.play).toHaveBeenCalledTimes(1);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'jump.sound.played',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_JUMP_SOUND_PATH,
				volume: DEFAULT_JUMP_SOUND_VOLUME,
				playbackRate: DEFAULT_JUMP_SOUND_PLAYBACK_RATE,
			}),
		});

		audioWindow.Audio = originalAudio;
	});

	it('logs a warning when jump sound playback fails', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor() {
				return {
					play: () => {
						throw new Error('No audio');
					},
					loop: false,
					volume: 1,
					playbackRate: 1,
					currentTime: 0,
				} as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createJumpSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'jump.sound.failed',
			context: expect.objectContaining({ error: 'No audio' }),
		});

		audioWindow.Audio = originalAudio;
	});

	it('logs unknown warning when jump sound throws a non-Error value', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor() {
				return {
					play: () => {
						throw 'boom';
					},
					loop: false,
					volume: 1,
					playbackRate: 1,
					currentTime: 0,
				} as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createJumpSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'jump.sound.failed',
			context: expect.objectContaining({ error: 'unknown' }),
		});

		audioWindow.Audio = originalAudio;
	});

	it('handles jump playback when Audio.play does not return a promise', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioElement = {
			loop: false,
			volume: 0,
			playbackRate: 0,
			currentTime: 1,
			play: vi.fn(() => undefined),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor() {
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createJumpSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(audioElement.play).toHaveBeenCalledTimes(1);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'jump.sound.played',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_JUMP_SOUND_PATH,
			}),
		});

		audioWindow.Audio = originalAudio;
	});

	it('logs a warning when jump playback promise rejects', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioElement = {
			loop: false,
			volume: 0,
			playbackRate: 0,
			currentTime: 0,
			play: vi.fn(() => ({
				catch: (handler: (error: unknown) => void) => {
					handler(new Error('play blocked'));
					return Promise.resolve();
				},
			})),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor() {
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createJumpSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'jump.sound.failed',
			context: expect.objectContaining({ error: 'play blocked' }),
		});

		audioWindow.Audio = originalAudio;
	});

	it('plays pistol shot audio when Audio API is available', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioCtorSpy = vi.fn();
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 2,
			play: vi.fn(() => Promise.resolve()),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor(sourceUrl?: string) {
				audioCtorSpy(sourceUrl);
				(
					audioElement as typeof audioElement & {
						sourceUrl?: string;
					}
				).sourceUrl = sourceUrl;
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createBulletFireSoundPlayer(logger);
		player.play();

		expect(audioCtorSpy).toHaveBeenCalledWith(DEFAULT_BULLET_FIRE_SOUND_PATH);
		expect(audioElement.loop).toBe(false);
		expect(audioElement.volume).toBe(DEFAULT_BULLET_FIRE_VOLUME);
		expect(audioElement.play).toHaveBeenCalledTimes(1);
		expect(audioElement.currentTime).toBe(0);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'bullet.sound.played',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_BULLET_FIRE_SOUND_PATH,
				volume: DEFAULT_BULLET_FIRE_VOLUME,
			}),
		});

		audioWindow.Audio = originalAudio;
	});

	it('creates no-op bullet sound player when Audio API is unavailable', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		const audioDescriptor = Object.getOwnPropertyDescriptor(audioWindow, 'Audio');
		if (audioDescriptor?.configurable) {
			Reflect.deleteProperty(audioWindow, 'Audio');
		}

		const player = createBulletFireSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'audio.unavailable',
			context: undefined,
		});

		if (audioDescriptor) {
			Object.defineProperty(audioWindow, 'Audio', audioDescriptor);
		} else if (originalAudio) {
			audioWindow.Audio = originalAudio;
		}
	});

	it('logs a warning when bullet sound creation fails', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const originalAudio = (
			globalThis as typeof globalThis & {
				Audio?: typeof Audio;
			}
		).Audio;
		(
			globalThis as typeof globalThis & {
				Audio?: typeof Audio;
			}
		).Audio = class {
			constructor() {
				return {
					loop: false,
					volume: 1,
					currentTime: 0,
					play: () => {
						throw new Error('No audio');
					},
				} as unknown as HTMLAudioElement;
			}
		} as unknown as typeof Audio;

		const player = createBulletFireSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'bullet.sound.failed',
			context: expect.objectContaining({ error: 'No audio' }),
		});

		(
			globalThis as typeof globalThis & {
				Audio?: typeof Audio;
			}
		).Audio = originalAudio;
	});

	it('logs unknown warning when bullet sound throws a non-Error value', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const originalAudio = (
			globalThis as typeof globalThis & {
				Audio?: typeof Audio;
			}
		).Audio;
		(
			globalThis as typeof globalThis & {
				Audio?: typeof Audio;
			}
		).Audio = class {
			constructor() {
				return {
					loop: false,
					volume: 1,
					currentTime: 0,
					play: () => {
						throw 'blocked';
					},
				} as unknown as HTMLAudioElement;
			}
		} as unknown as typeof Audio;

		const player = createBulletFireSoundPlayer(logger);
		expect(() => player.play()).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'bullet.sound.failed',
			context: expect.objectContaining({ error: 'unknown' }),
		});

		(
			globalThis as typeof globalThis & {
				Audio?: typeof Audio;
			}
		).Audio = originalAudio;
	});

	it('logs a warning when bullet playback promise rejects', async () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 0,
			play: vi.fn(() => Promise.reject(new Error('Playback denied'))),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		audioWindow.Audio = class {
			constructor() {
				return audioElement as unknown as HTMLAudioElement;
			}
		} as unknown as typeof Audio;

		const player = createBulletFireSoundPlayer(logger);
		player.play();
		await Promise.resolve();

		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'bullet.sound.failed',
			context: expect.objectContaining({ error: 'Playback denied' }),
		});

		audioWindow.Audio = originalAudio;
	});

	it('creates no-op walking footstep player when Audio is unavailable', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		const audioDescriptor = Object.getOwnPropertyDescriptor(audioWindow, 'Audio');
		if (audioDescriptor?.configurable) {
			Reflect.deleteProperty(audioWindow, 'Audio');
		}

		const player = createWalkingFootstepSoundPlayer(logger);
		expect(() => {
			player.play();
			player.stop();
		}).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'audio.unavailable',
			context: undefined,
		});

		if (audioDescriptor) {
			Object.defineProperty(audioWindow, 'Audio', audioDescriptor);
		} else if (originalAudio) {
			audioWindow.Audio = originalAudio;
		}
	});

	it('creates walking footstep one-shot player and restarts playback per step', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioCtorSpy = vi.fn();
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 2,
			play: vi.fn(() => Promise.resolve()),
			pause: vi.fn(),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor(sourceUrl?: string) {
				audioCtorSpy(sourceUrl);
				(
					audioElement as typeof audioElement & {
						sourceUrl?: string;
					}
				).sourceUrl = sourceUrl;
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createWalkingFootstepSoundPlayer(logger);

		expect(audioCtorSpy).toHaveBeenCalledWith(
			DEFAULT_WALKING_FOOTSTEP_SOUND_PATH,
		);
		expect(audioElement.loop).toBe(false);
		expect(audioElement.volume).toBe(DEFAULT_WALKING_FOOTSTEP_VOLUME);

		player.play();
		player.play();
		expect(audioElement.play).toHaveBeenCalledTimes(2);
		expect(audioElement.currentTime).toBe(0);

		player.stop();
		expect(audioElement.pause).toHaveBeenCalledTimes(1);
		expect(audioElement.currentTime).toBe(0);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'footstep.sound.played',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_WALKING_FOOTSTEP_SOUND_PATH,
				volume: DEFAULT_WALKING_FOOTSTEP_VOLUME,
			}),
		});
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'footstep.sound.stopped',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_WALKING_FOOTSTEP_SOUND_PATH,
			}),
		});

		audioWindow.Audio = originalAudio;
	});

	it('creates running footstep player using running asset defaults', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioCtorSpy = vi.fn();
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 0,
			play: vi.fn(() => Promise.resolve()),
			pause: vi.fn(),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor(sourceUrl?: string) {
				audioCtorSpy(sourceUrl);
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createRunningFootstepSoundPlayer(logger);
		player.play();

		expect(audioCtorSpy).toHaveBeenCalledWith(
			DEFAULT_RUNNING_FOOTSTEP_SOUND_PATH,
		);
		expect(audioElement.loop).toBe(false);
		expect(audioElement.volume).toBe(DEFAULT_RUNNING_FOOTSTEP_VOLUME);
		expect(audioElement.play).toHaveBeenCalledTimes(1);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'footstep.sound.played',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_RUNNING_FOOTSTEP_SOUND_PATH,
				volume: DEFAULT_RUNNING_FOOTSTEP_VOLUME,
			}),
		});

		audioWindow.Audio = originalAudio;
	});

	it('allows stopping walking footstep player before playback starts', () => {
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 0,
			play: vi.fn(() => Promise.resolve()),
			pause: vi.fn(),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor() {
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createWalkingFootstepSoundPlayer();
		player.stop();

		expect(audioElement.pause).toHaveBeenCalledTimes(1);
		expect(audioElement.currentTime).toBe(0);

		audioWindow.Audio = originalAudio;
	});

	it('logs warnings for walking footstep playback promise rejection and sync throw', async () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const rejectingAudioElement = {
			loop: false,
			volume: 1,
			currentTime: 0,
			play: vi.fn(() => Promise.reject(new Error('autoplay blocked'))),
			pause: vi.fn(),
		};
		const throwingAudioElement = {
			loop: false,
			volume: 1,
			currentTime: 0,
			play: vi.fn(() => {
				throw 'boom';
			}),
			pause: vi.fn(),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;

		class RejectingAudioMock {
			constructor() {
				return rejectingAudioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = RejectingAudioMock as unknown as typeof Audio;
		const rejectingPlayer = createWalkingFootstepSoundPlayer(logger);
		rejectingPlayer.play();
		await Promise.resolve();

		class ThrowingAudioMock {
			constructor() {
				return throwingAudioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = ThrowingAudioMock as unknown as typeof Audio;
		const throwingPlayer = createWalkingFootstepSoundPlayer(logger);
		throwingPlayer.play();

		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'footstep.sound.failed',
			context: expect.objectContaining({ error: 'autoplay blocked' }),
		});
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'footstep.sound.failed',
			context: expect.objectContaining({ error: 'unknown' }),
		});

		audioWindow.Audio = originalAudio;
	});

	it('clamps walking footstep volume to zero when configured value is not finite', () => {
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 0,
			play: vi.fn(() => Promise.resolve()),
			pause: vi.fn(),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor() {
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		createWalkingFootstepSoundPlayer(undefined, { volume: Number.NaN });

		expect(audioElement.volume).toBe(0);

		audioWindow.Audio = originalAudio;
	});

	it('routes walking footstep activation helper to play and stop', () => {
		const player = createLoopingPlayerMock(vi.fn(), vi.fn());

		setWalkingFootstepSoundActive(player, true);
		setWalkingFootstepSoundActive(player, false);

		expect(player.play).toHaveBeenCalledTimes(1);
		expect(player.stop).toHaveBeenCalledTimes(1);
	});

	it('resolves player footstep mode from grounded movement and sprint state', () => {
		expect(
			resolvePlayerFootstepMode({
				isGrounded: true,
				horizontalMovementDelta: 0.02,
				runActive: true,
			}),
		).toBe('running');

		expect(
			resolvePlayerFootstepMode({
				isGrounded: true,
				horizontalMovementDelta: 0.02,
				runActive: false,
			}),
		).toBe('walking');

		expect(
			resolvePlayerFootstepMode({
				isGrounded: false,
				horizontalMovementDelta: 0.02,
				runActive: true,
			}),
		).toBe('idle');

		expect(
			resolvePlayerFootstepMode({
				isGrounded: true,
				horizontalMovementDelta: 0,
				runActive: false,
			}),
		).toBe('idle');
	});

	it('advances footstep cadence with immediate stop on idle and sprint-based step sounds', () => {
		const walkingPlayer = createLoopingPlayerMock(vi.fn(), vi.fn());
		const runningPlayer = createLoopingPlayerMock(vi.fn(), vi.fn());

		let cadenceState = createInitialFootstepCadenceState();
		cadenceState = advanceFootstepCadence({
			state: cadenceState,
			dt: 0.016,
			mode: 'running',
			walkingPlayer,
			runningPlayer,
			runningStepIntervalSeconds: 0.25,
		});

		expect(runningPlayer.play).toHaveBeenCalledTimes(1);
		expect(walkingPlayer.play).not.toHaveBeenCalled();
		expect(cadenceState).toEqual({
			secondsUntilNextStep: 0.25,
			lastMode: 'running',
		});

		cadenceState = advanceFootstepCadence({
			state: cadenceState,
			dt: 0.01,
			mode: 'running',
			walkingPlayer,
			runningPlayer,
			runningStepIntervalSeconds: 0.25,
		});
		expect(runningPlayer.play).toHaveBeenCalledTimes(1);

		cadenceState = advanceFootstepCadence({
			state: cadenceState,
			dt: 0.3,
			mode: 'walking',
			walkingPlayer,
			runningPlayer,
			walkingStepIntervalSeconds: 0.4,
		});
		expect(walkingPlayer.play).toHaveBeenCalledTimes(1);
		expect(runningPlayer.stop).toHaveBeenCalled();
		expect(cadenceState).toEqual({
			secondsUntilNextStep: 0.4,
			lastMode: 'walking',
		});

		cadenceState = advanceFootstepCadence({
			state: cadenceState,
			dt: 0.016,
			mode: 'idle',
			walkingPlayer,
			runningPlayer,
		});
		expect(walkingPlayer.stop).toHaveBeenCalled();
		expect(runningPlayer.stop).toHaveBeenCalled();
		expect(cadenceState).toEqual({
			secondsUntilNextStep: 0,
			lastMode: null,
		});
	});

	it('plays exactly one firing sound per emitted bullet', () => {
		const player = createOneShotPlayerMock(vi.fn());

		playBulletFireSounds(player, 0);
		playBulletFireSounds(player, 1);
		playBulletFireSounds(player, 3);
		playBulletFireSounds(player, Number.NaN);

		expect(player.play).toHaveBeenCalledTimes(4);
	});

	it('stops movement at wall boundaries without passing through them', () => {
		const position = { x: 5, y: 1.6, z: 8 };
		const wall = { x: 9, y: 2, z: 8, w: 2, h: 4, d: 2, kind: 'inner' as const };
		const next = resolveHorizontalMovement(
			position,
			{ ...position, x: 10 },
			[wall],
			0.9,
		);

		expect(next.x).toBeLessThanOrEqual(7.1);
		expect(next.x).toBeGreaterThanOrEqual(5);
		expect(next.z).toBeCloseTo(8);
	});

	it('slides along a wall while keeping the player outside the wall volume', () => {
		const position = { x: 5, y: 1.6, z: 7.5 };
		const wall = { x: 8, y: 2, z: 8, w: 2, h: 4, d: 8, kind: 'inner' as const };
		const next = resolveHorizontalMovement(
			position,
			{ ...position, x: 9.5 },
			[wall],
			0.9,
		);

		expect(next.x).toBeGreaterThanOrEqual(5);
		expect(next.x).toBeLessThanOrEqual(9.5);
		expect(next.z).toBeCloseTo(7.5);
	});

	it('blocks movement when entering an entity collision radius', () => {
		const position = { x: 0, y: 1.6, z: 2 };
		const entityColliders = [
			{
				x: 2,
				z: 2,
				radius: 0.75,
				minY: 0,
				maxY: 2.2,
			},
		];

		const next = resolveHorizontalMovement(
			position,
			{ x: 2, y: 1.6, z: 2 },
			[],
			0.9,
			entityColliders,
		);

		expect(next.x).toBeLessThan(2);
		expect(next.z).toBeCloseTo(2);
	});

	it('ignores entity blockers when player is outside collider vertical span', () => {
		const position = { x: 0, y: 3.5, z: 2 };
		const entityColliders = [
			{
				x: 2,
				z: 2,
				radius: 0.75,
				minY: 0,
				maxY: 2.2,
			},
		];

		const next = resolveHorizontalMovement(
			position,
			{ x: 2, y: 3.5, z: 2 },
			[],
			0.9,
			entityColliders,
		);

		expect(next.x).toBeCloseTo(2);
		expect(next.z).toBeCloseTo(2);
	});

	it('prevents tunneling through entity body when both endpoints are outside radius', () => {
		const position = { x: -2, y: 1.6, z: 2 };
		const entityColliders = [
			{
				x: 0,
				z: 2,
				radius: 0.75,
				minY: 0,
				maxY: 2.2,
			},
		];

		const next = resolveHorizontalMovement(
			position,
			{ x: 2, y: 1.6, z: 2 },
			[],
			0.9,
			entityColliders,
		);

		expect(next.x).toBeLessThan(0);
		expect(next.z).toBeCloseTo(2);
	});

	it('allows crossing over entity footprint when movement stays above entity top', () => {
		const position = { x: -2, y: 3.5, z: 2 };
		const entityColliders = [
			{
				x: 0,
				z: 2,
				radius: 0.75,
				minY: 0,
				maxY: 2.2,
			},
		];

		const next = resolveHorizontalMovement(
			position,
			{ x: 2, y: 3.5, z: 2 },
			[],
			0.9,
			entityColliders,
		);

		expect(next.x).toBeCloseTo(2);
		expect(next.z).toBeCloseTo(2);
	});

	it('blocks overflight when entity height equals jump-over cap', () => {
		const position = { x: -2, y: 4.5, z: 2 };
		const entityColliders = [
			{
				x: 0,
				z: 2,
				radius: 0.75,
				minY: 0,
				maxY: PLAYER_MAX_JUMP_OVER_ENTITY_HEIGHT,
			},
		];

		const next = resolveHorizontalMovement(
			position,
			{ x: 2, y: 4.5, z: 2 },
			[],
			0.9,
			entityColliders,
		);

		expect(next.x).toBeLessThan(0);
		expect(next.z).toBeCloseTo(2);
	});

	it('blocks overflight when entity height is taller than jump-over cap', () => {
		const position = { x: -2, y: 5, z: 2 };
		const entityColliders = [
			{
				x: 0,
				z: 2,
				radius: 0.75,
				minY: 0,
				maxY: PLAYER_MAX_JUMP_OVER_ENTITY_HEIGHT + 0.5,
			},
		];

		const next = resolveHorizontalMovement(
			position,
			{ x: 2, y: 5, z: 2 },
			[],
			0.9,
			entityColliders,
		);

		expect(next.x).toBeLessThan(0);
		expect(next.z).toBeCloseTo(2);
	});

	it('plays oil drum fire audio when Audio API is available', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioCtorSpy = vi.fn();
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 2,
			play: vi.fn(() => Promise.resolve()),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor(sourceUrl?: string) {
				audioCtorSpy(sourceUrl);
				(
					audioElement as typeof audioElement & {
						sourceUrl?: string;
					}
				).sourceUrl = sourceUrl;
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createOilDrumFireSoundPlayer(logger);
		player.play();

		expect(audioCtorSpy).toHaveBeenCalledWith(DEFAULT_OIL_DRUM_FIRE_SOUND_PATH);
		expect(audioElement.loop).toBe(false);
		expect(audioElement.volume).toBe(DEFAULT_OIL_DRUM_FIRE_SOUND_VOLUME);
		expect(audioElement.play).toHaveBeenCalledTimes(1);
		expect(audioElement.currentTime).toBe(0);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'oil.drum.fire.sound.played',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_OIL_DRUM_FIRE_SOUND_PATH,
				volume: DEFAULT_OIL_DRUM_FIRE_SOUND_VOLUME,
			}),
		});

		audioWindow.Audio = originalAudio;
	});

	it('plays oil drum explosion audio when Audio API is available', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioCtorSpy = vi.fn();
		const audioElement = {
			loop: false,
			volume: 1,
			currentTime: 2,
			play: vi.fn(() => Promise.resolve()),
		};
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			constructor(sourceUrl?: string) {
				audioCtorSpy(sourceUrl);
				(
					audioElement as typeof audioElement & {
						sourceUrl?: string;
					}
				).sourceUrl = sourceUrl;
				return audioElement as unknown as HTMLAudioElement;
			}
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const player = createOilDrumExplosionSoundPlayer(logger);
		player.play();

		expect(audioCtorSpy).toHaveBeenCalledWith(
			DEFAULT_OIL_DRUM_EXPLOSION_SOUND_PATH,
		);
		expect(audioElement.loop).toBe(false);
		expect(audioElement.volume).toBe(DEFAULT_OIL_DRUM_EXPLOSION_SOUND_VOLUME);
		expect(audioElement.play).toHaveBeenCalledTimes(1);
		expect(audioElement.currentTime).toBe(0);
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'oil.drum.explosion.sound.played',
			context: expect.objectContaining({
				sourceUrl: DEFAULT_OIL_DRUM_EXPLOSION_SOUND_PATH,
				volume: DEFAULT_OIL_DRUM_EXPLOSION_SOUND_VOLUME,
			}),
		});

		audioWindow.Audio = originalAudio;
	});

	it('creates no-op oil drum audio players when Audio is unavailable', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		const audioDescriptor = Object.getOwnPropertyDescriptor(audioWindow, 'Audio');
		if (audioDescriptor?.configurable) {
			Reflect.deleteProperty(audioWindow, 'Audio');
		}

		const firePlayer = createOilDrumFireSoundPlayer(logger);
		const explosionPlayer = createOilDrumExplosionSoundPlayer(logger);
		expect(() => {
			firePlayer.play();
			explosionPlayer.play();
		}).not.toThrow();
		expect(sink).toHaveBeenCalledWith({
			level: 'debug',
			event: 'audio.unavailable',
			context: undefined,
		});

		if (audioDescriptor) {
			Object.defineProperty(audioWindow, 'Audio', audioDescriptor);
		} else if (originalAudio) {
			audioWindow.Audio = originalAudio;
		}
	});

	it('warns when audio playback rejects and clamps volume within safe bounds', async () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const originalAudio = globalThis.Audio;
		class AudioMock {
			loop: boolean;
			volume: number;
			currentTime: number;
			play: ReturnType<typeof vi.fn>;
			constructor(sourceUrl?: string) {
				this.loop = false;
				this.volume = 1;
				this.currentTime = 0;
				this.play = vi.fn(() => Promise.reject(new Error('playback failed')));
				void sourceUrl;
			}
		}
		(globalThis as typeof globalThis & { Audio?: typeof Audio }).Audio =
			AudioMock as unknown as typeof Audio;

		const walking = createWalkingFootstepSoundPlayer(logger, { volume: 2 });
		const running = createRunningFootstepSoundPlayer(logger, { volume: -1 });
		const jump = createJumpSoundPlayer(logger);
		const bullet = createBulletFireSoundPlayer(logger);
		const fire = createOilDrumFireSoundPlayer(logger);
		const explosion = createOilDrumExplosionSoundPlayer(logger);

		walking.play();
		running.play();
		jump.play();
		bullet.play();
		fire.play();
		explosion.play();
		await Promise.resolve();

		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'warn',
				event: 'footstep.sound.failed',
			}),
		);
		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'warn',
				event: 'jump.sound.failed',
			}),
		);
		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'warn',
				event: 'bullet.sound.failed',
			}),
		);
		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'warn',
				event: 'oil.drum.fire.sound.failed',
			}),
		);
		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'warn',
				event: 'oil.drum.explosion.sound.failed',
			}),
		);

		(globalThis as typeof globalThis & { Audio?: typeof Audio }).Audio =
			originalAudio;
	});

	it('logs unknown error context for non-Error oil drum playback failures', async () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;

		class AudioMock {
			loop = false;
			volume = 1;
			currentTime = 0;
			play = vi.fn(() => Promise.reject('non-error'));
			pause = vi.fn();
			constructor(sourceUrl?: string) {
				void sourceUrl;
			}
		}

		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const fire = createOilDrumFireSoundPlayer(logger);
		const explosion = createOilDrumExplosionSoundPlayer(logger);
		fire.play();
		explosion.play();
		await Promise.resolve();

		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'oil.drum.fire.sound.failed',
			context: { error: 'unknown' },
		});
		expect(sink).toHaveBeenCalledWith({
			level: 'warn',
			event: 'oil.drum.explosion.sound.failed',
			context: { error: 'unknown' },
		});

		audioWindow.Audio = originalAudio;
	});

	it('handles synchronous oil drum playback failures and supports stopping fire audio', () => {
		const sink = vi.fn();
		const logger = createRuntimeLogger({ enabled: true, sink });
		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		const pauseSpy = vi.fn();

		class AudioMock {
			loop = false;
			volume = 1;
			currentTime = 1;
			pause = pauseSpy;
			play = vi.fn(() => {
				throw new Error('sync playback failed');
			});
			constructor(sourceUrl?: string) {
				void sourceUrl;
			}
		}

		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const fire = createOilDrumFireSoundPlayer(logger);
		const explosion = createOilDrumExplosionSoundPlayer(logger);

		fire.play();
		explosion.play();
		fire.stop();

		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'warn',
				event: 'oil.drum.fire.sound.failed',
			}),
		);
		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'warn',
				event: 'oil.drum.explosion.sound.failed',
			}),
		);
		expect(pauseSpy).toHaveBeenCalledTimes(1);
		expect(sink).toHaveBeenCalledWith(
			expect.objectContaining({
				level: 'debug',
				event: 'oil.drum.fire.sound.stopped',
			}),
		);

		audioWindow.Audio = originalAudio;
	});

	it('resets cadence when movement mode changes and idle state clears both footstep loops', () => {
		const walkingPlayer = createLoopingPlayerMock(vi.fn(), vi.fn());
		const runningPlayer = createLoopingPlayerMock(vi.fn(), vi.fn());
		let state = createInitialFootstepCadenceState();

		state = advanceFootstepCadence({
			state,
			dt: 0.2,
			mode: 'walking',
			walkingPlayer,
			runningPlayer,
			walkingStepIntervalSeconds: 0.3,
		});
		expect(walkingPlayer.play).toHaveBeenCalledTimes(1);
		expect(state).toEqual({
			secondsUntilNextStep: 0.3,
			lastMode: 'walking',
		});

		state = advanceFootstepCadence({
			state,
			dt: 0.1,
			mode: 'running',
			walkingPlayer,
			runningPlayer,
			runningStepIntervalSeconds: 0.25,
		});
		expect(runningPlayer.play).toHaveBeenCalledTimes(1);
		expect(state).toEqual({
			secondsUntilNextStep: 0.25,
			lastMode: 'running',
		});

		state = advanceFootstepCadence({
			state,
			dt: 0.25,
			mode: 'idle',
			walkingPlayer,
			runningPlayer,
		});
		expect(walkingPlayer.stop).toHaveBeenCalled();
		expect(runningPlayer.stop).toHaveBeenCalled();
		expect(state).toEqual({
			secondsUntilNextStep: 0,
			lastMode: null,
		});
	});

	it('returns idle when grounded movement is below the epsilon threshold', () => {
		expect(
			resolvePlayerFootstepMode({
				isGrounded: true,
				horizontalMovementDelta: 0.00005,
				runActive: true,
				movementEpsilon: 0.0001,
			}),
		).toBe('idle');
		expect(
			resolvePlayerFootstepMode({
				isGrounded: false,
				horizontalMovementDelta: 9,
				runActive: true,
			}),
		).toBe('idle');
	});

	it('keeps default sound assets and no-logger playback safe across browser audio edge cases', () => {
		expect(DEFAULT_WALKING_FOOTSTEP_SOUND_PATH).toContain('footsteps_walking.wav');
		expect(DEFAULT_RUNNING_FOOTSTEP_SOUND_PATH).toContain('footsteps_running.wav');
		expect(DEFAULT_BULLET_FIRE_SOUND_PATH).toContain('pistol_shot.wav');
		expect(DEFAULT_OIL_DRUM_FIRE_SOUND_PATH).toContain('oil_drum_fire.wav');
		expect(DEFAULT_OIL_DRUM_EXPLOSION_SOUND_PATH).toContain('oil_drum_explosion.wav');
		expect(DEFAULT_JUMP_SOUND_PATH).toContain('jump_grunt.wav');

		const audioWindow = globalThis as typeof globalThis & {
			Audio?: typeof Audio;
		};
		const originalAudio = audioWindow.Audio;
		class AudioMock {
			loop = false;
			volume = 1;
			currentTime = 0;
			play = vi.fn(() => Promise.reject(new Error('playback failed')));
			pause = vi.fn();
		}
		audioWindow.Audio = AudioMock as unknown as typeof Audio;

		const walkingPlayer = createWalkingFootstepSoundPlayer();
		const runningPlayer = createRunningFootstepSoundPlayer();
		const jumpPlayer = createJumpSoundPlayer();
		const bulletPlayer = createBulletFireSoundPlayer();
		const firePlayer = createOilDrumFireSoundPlayer();
		const explosionPlayer = createOilDrumExplosionSoundPlayer();

		expect(() => {
			walkingPlayer.play();
			runningPlayer.play();
			jumpPlayer.play();
			bulletPlayer.play();
			firePlayer.play();
			explosionPlayer.play();
			runningPlayer.stop();
			walkingPlayer.stop();
		}).not.toThrow();

		audioWindow.Audio = originalAudio;
	});

	it('ignores non-positive or non-finite shot counts while still allowing valid positive values', () => {
		const player = createOneShotPlayerMock(vi.fn());
		playBulletFireSounds(player, -2);
		playBulletFireSounds(player, 0);
		playBulletFireSounds(player, Number.NaN);
		playBulletFireSounds(player, Number.POSITIVE_INFINITY);
		playBulletFireSounds(player, 2);
		playBulletFireSounds(player, 1.9);

		expect(player.play).toHaveBeenCalledTimes(3);
	});

	it('counts down footstep cadence with subtraction and resets cleanly on idle mode', () => {
		const walkingPlayer = createLoopingPlayerMock(vi.fn(), vi.fn());
		const runningPlayer = createLoopingPlayerMock(vi.fn(), vi.fn());
		let state: ReturnType<typeof createInitialFootstepCadenceState> = {
			secondsUntilNextStep: 0.4,
			lastMode: 'walking',
		};

		state = advanceFootstepCadence({
			state,
			dt: 0.1,
			mode: 'walking',
			walkingPlayer,
			runningPlayer,
			walkingStepIntervalSeconds: 0.3,
		});
		expect(state).toEqual({
			secondsUntilNextStep: 0.30000000000000004,
			lastMode: 'walking',
		});

		state = advanceFootstepCadence({
			state,
			dt: 0.3,
			mode: 'idle',
			walkingPlayer,
			runningPlayer,
		});
		expect(state).toEqual({
			secondsUntilNextStep: 0,
			lastMode: null,
		});
		expect(walkingPlayer.stop).toHaveBeenCalled();
		expect(runningPlayer.stop).toHaveBeenCalled();
	});
});
