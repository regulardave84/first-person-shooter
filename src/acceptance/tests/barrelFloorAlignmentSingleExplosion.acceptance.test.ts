import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
	DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FPS,
	DEFAULT_OIL_DRUM_EXPLOSION_FRAME_ASSET_PATHS,
	DEFAULT_OIL_DRUM_EXPLOSION_START_FRAME_INDEX,
	DEFAULT_OIL_DRUM_FIRE_ANIMATION_FPS,
	DEFAULT_OIL_DRUM_FIRE_ANIMATION_FRAME_COUNT,
	DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS,
	DEFAULT_OIL_DRUM_SPRITE_BOTTOM_PADDING_RATIO,
	DEFAULT_OIL_DRUM_SPRITE_CENTER,
	DEFAULT_OIL_DRUM_SPRITE_SCALE,
	advanceOilDrumExplosionAnimation,
	advanceOilDrumFireAnimation,
	applyOilDrumHit,
	createOilDrumMovementCollider,
	hasReachedOilDrumExplosionSoundCue,
	resolveOilDrumSpawnPosition,
} from '../../app/oilDrumEntity';

function createFrameTexturesAndLoader(): {
	frameTextures: THREE.Texture[];
	load: (url: string, onLoad?: (texture: THREE.Texture) => void) => THREE.Texture;
} {
	const frameTextures = DEFAULT_OIL_DRUM_EXPLOSION_FRAME_ASSET_PATHS.map(
		() => new THREE.Texture(),
	);
	const load = vi.fn(
		(url: string, onLoad?: (texture: THREE.Texture) => void) => {
			const index = DEFAULT_OIL_DRUM_EXPLOSION_FRAME_ASSET_PATHS.indexOf(url);
			const texture = frameTextures[Math.max(0, index)];
			onLoad?.(texture);
			return texture;
		},
	);
	return { frameTextures, load };
}

function createExplodingSprite(): {
	sprite: THREE.Sprite;
	frameTextures: THREE.Texture[];
	load: (url: string, onLoad?: (texture: THREE.Texture) => void) => THREE.Texture;
} {
	const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
	const { frameTextures, load } = createFrameTexturesAndLoader();
	applyOilDrumHit({
		health: { currentHealth: 5, maxHealth: 100 },
		source: 'bullet',
		bulletDamage: 35,
		sprite,
		textureLoader: { load },
	});
	return { sprite, frameTextures, load };
}

describe('Acceptance: Barrel floor alignment and single explosion playback', () => {
	it('Barrel sprite bottom rests just above the floor', () => {
		const playerStartPosition = { x: 0, y: 1.6, z: 6 };

		const spawn = resolveOilDrumSpawnPosition(playerStartPosition);
		const visibleBottomY =
			spawn.y -
			DEFAULT_OIL_DRUM_SPRITE_SCALE.y * DEFAULT_OIL_DRUM_SPRITE_CENTER.y +
			DEFAULT_OIL_DRUM_SPRITE_SCALE.y *
				DEFAULT_OIL_DRUM_SPRITE_BOTTOM_PADDING_RATIO;

		expect(visibleBottomY).toBeGreaterThanOrEqual(0);
		expect(visibleBottomY).toBeLessThanOrEqual(0.1);

		const collider = createOilDrumMovementCollider(spawn);
		expect(collider.x).toBeCloseTo(spawn.x);
		expect(collider.z).toBeCloseTo(spawn.z);
	});

	it('Fire loop excludes explosion frames', () => {
		const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
		const { frameTextures, load } = createFrameTexturesAndLoader();
		applyOilDrumHit({
			health: { currentHealth: 65, maxHealth: 100 },
			source: 'bullet',
			bulletDamage: 35,
			sprite,
			textureLoader: { load },
		});

		const health = { currentHealth: 30, maxHealth: 100 };
		const frameDuration = 1 / DEFAULT_OIL_DRUM_FIRE_ANIMATION_FPS;
		const totalTicks = 2 * DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS.length;
		const explosionFrameTextures = frameTextures.slice(
			DEFAULT_OIL_DRUM_EXPLOSION_START_FRAME_INDEX,
		);
		const displayedMaps: THREE.Texture[] = [];
		for (let tick = 0; tick < totalTicks; tick += 1) {
			advanceOilDrumFireAnimation({
				health,
				sprite,
				deltaSeconds: frameDuration,
			});
			displayedMaps.push(
				(sprite.material as THREE.SpriteMaterial).map as THREE.Texture,
			);
		}

		for (const displayedMap of displayedMaps) {
			expect(explosionFrameTextures).not.toContain(displayedMap);
		}
		expect(displayedMaps[displayedMaps.length - 1]).toBe(
			frameTextures[DEFAULT_OIL_DRUM_EXPLOSION_START_FRAME_INDEX - 1],
		);
	});

	it('Explosion plays once starting at frame 055', () => {
		const { sprite, frameTextures, load } = createExplodingSprite();

		advanceOilDrumExplosionAnimation({
			health: { currentHealth: 0, maxHealth: 100 },
			sprite,
			deltaSeconds: 0,
			textureLoader: { load },
		});
		expect((sprite.material as THREE.SpriteMaterial).map).toBe(
			frameTextures[DEFAULT_OIL_DRUM_EXPLOSION_START_FRAME_INDEX],
		);

		advanceOilDrumExplosionAnimation({
			health: { currentHealth: 0, maxHealth: 100 },
			sprite,
			deltaSeconds:
				(2 * frameTextures.length) / DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FPS,
			textureLoader: { load },
		});
		expect((sprite.material as THREE.SpriteMaterial).map).toBe(
			frameTextures[frameTextures.length - 1],
		);
		expect(
			(sprite.userData as { oilDrumVisualState?: string }).oilDrumVisualState,
		).toBe('destroyed');
	});

	it('Explosion sound triggers at frame 055 exactly once', () => {
		const { sprite, load } = createExplodingSprite();

		advanceOilDrumExplosionAnimation({
			health: { currentHealth: 0, maxHealth: 100 },
			sprite,
			deltaSeconds: 0,
			textureLoader: { load },
		});

		expect(hasReachedOilDrumExplosionSoundCue(sprite)).toBe(true);

		let cueTriggerCount = 0;
		let hasPlayed = false;
		for (let tick = 0; tick < 60; tick += 1) {
			advanceOilDrumExplosionAnimation({
				health: { currentHealth: 0, maxHealth: 100 },
				sprite,
				deltaSeconds: 1 / DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FPS,
				textureLoader: { load },
			});
			const cueReached = hasReachedOilDrumExplosionSoundCue(sprite);
			if (cueReached && !hasPlayed) {
				cueTriggerCount += 1;
				hasPlayed = true;
			}
			if (!cueReached) {
				hasPlayed = false;
			}
		}

		expect(cueTriggerCount).toBeLessThanOrEqual(1);
		expect(hasReachedOilDrumExplosionSoundCue(sprite)).toBe(true);
	});

	it('Destroyed barrel does not replay the explosion', () => {
		const { sprite, frameTextures, load } = createExplodingSprite();

		advanceOilDrumExplosionAnimation({
			health: { currentHealth: 0, maxHealth: 100 },
			sprite,
			deltaSeconds:
				(2 * frameTextures.length) / DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FPS,
			textureLoader: { load },
		});
		const finalMap = (sprite.material as THREE.SpriteMaterial).map;

		for (let tick = 0; tick < 30; tick += 1) {
			advanceOilDrumExplosionAnimation({
				health: { currentHealth: 0, maxHealth: 100 },
				sprite,
				deltaSeconds: 1 / DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FPS,
				textureLoader: { load },
			});
		}

		expect((sprite.material as THREE.SpriteMaterial).map).toBe(finalMap);
		expect(finalMap).toBe(frameTextures[frameTextures.length - 1]);
		expect(
			(sprite.userData as { oilDrumVisualState?: string }).oilDrumVisualState,
		).toBe('destroyed');
		expect(DEFAULT_OIL_DRUM_FIRE_ANIMATION_FRAME_COUNT).toBe(
			DEFAULT_OIL_DRUM_EXPLOSION_START_FRAME_INDEX,
		);
	});
});
