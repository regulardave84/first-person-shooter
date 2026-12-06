import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
	DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FPS,
	DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FRAME_COUNT,
	DEFAULT_OIL_DRUM_EXPLOSION_FRAME_ASSET_PATHS,
	DEFAULT_OIL_DRUM_FIRE_ANIMATION_FPS,
	DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS,
	advanceOilDrumExplosionAnimation,
	advanceOilDrumFireAnimation,
	applyOilDrumHit,
} from '../../app/oilDrumEntity';

describe('Acceptance: Oil drum uses unified barrel frame animation sequence', () => {
	it('Fire-eligible oil drum starts unified barrel frame sequence', () => {
		const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
		const frameTextures = DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS.map(
			() => new THREE.Texture(),
		);
		const load = vi.fn((url: string) => {
			const textureIndex =
				DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS.indexOf(url);
			return frameTextures[Math.max(0, textureIndex)];
		});

		applyOilDrumHit({
			health: { currentHealth: 65, maxHealth: 100 },
			source: 'bullet',
			bulletDamage: 35,
			sprite,
			textureLoader: { load },
		});

		expect(DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS[0]).toContain(
			'barrel_frames/barrel_001.png',
		);
		expect((sprite.material as THREE.SpriteMaterial).map).toBe(frameTextures[0]);
	});

	it('Unified barrel frame sequence advances with adjusted cadence', () => {
		const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
		const frameTextures = DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS.map(
			() => new THREE.Texture(),
		);
		const load = vi.fn(
			(url: string, onLoad?: (texture: THREE.Texture) => void) => {
				const textureIndex =
					DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS.indexOf(url);
				const texture = frameTextures[Math.max(0, textureIndex)];
				onLoad?.(texture);
				return texture;
			},
		);

		applyOilDrumHit({
			health: { currentHealth: 65, maxHealth: 100 },
			source: 'bullet',
			bulletDamage: 35,
			sprite,
			textureLoader: { load },
		});
		advanceOilDrumFireAnimation({
			health: { currentHealth: 30, maxHealth: 100 },
			sprite,
			deltaSeconds: 1 / DEFAULT_OIL_DRUM_FIRE_ANIMATION_FPS,
		});

		expect(DEFAULT_OIL_DRUM_FIRE_ANIMATION_FPS).toBe(15);
		expect((sprite.material as THREE.SpriteMaterial).map).toBe(frameTextures[1]);
	});

	it('Sequence completion persists the final barrel frame', () => {
		const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
		const frameTextures = DEFAULT_OIL_DRUM_EXPLOSION_FRAME_ASSET_PATHS.map(
			() => new THREE.Texture(),
		);
		const load = vi.fn(
			(url: string, onLoad?: (texture: THREE.Texture) => void) => {
				const textureIndex =
					DEFAULT_OIL_DRUM_EXPLOSION_FRAME_ASSET_PATHS.indexOf(url);
				const texture = frameTextures[Math.max(0, textureIndex)];
				onLoad?.(texture);
				return texture;
			},
		);

		applyOilDrumHit({
			health: { currentHealth: 5, maxHealth: 100 },
			source: 'bullet',
			bulletDamage: 35,
			sprite,
			textureLoader: { load },
		});
		advanceOilDrumExplosionAnimation({
			health: { currentHealth: 0, maxHealth: 100 },
			sprite,
			deltaSeconds:
				(2 * DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FRAME_COUNT) /
				DEFAULT_OIL_DRUM_EXPLOSION_ANIMATION_FPS,
			textureLoader: { load },
		});

		expect((sprite.material as THREE.SpriteMaterial).map).toBe(
			frameTextures[frameTextures.length - 1],
		);
		expect(
			(sprite.userData as { oilDrumVisualState?: string }).oilDrumVisualState,
		).toBe('destroyed');
	});

	it('Missing frame files do not break sequence playback', () => {
		const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
		const frameTextures = DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS.map(
			() => new THREE.Texture(),
		);
		const failedFrameUrl = DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS[1];
		const load = vi.fn(
			(
				url: string,
				onLoad?: (texture: THREE.Texture) => void,
				_onProgress?: (event: ProgressEvent<EventTarget>) => void,
				onError?: (error: unknown) => void,
			) => {
				const textureIndex =
					DEFAULT_OIL_DRUM_ON_FIRE_FRAME_ASSET_PATHS.indexOf(url);
				const texture = frameTextures[Math.max(0, textureIndex)];
				if (url === failedFrameUrl) {
					onError?.(new Error('missing frame'));
				} else {
					onLoad?.(texture);
				}
				return texture;
			},
		);

		applyOilDrumHit({
			health: { currentHealth: 65, maxHealth: 100 },
			source: 'bullet',
			bulletDamage: 35,
			sprite,
			textureLoader: { load },
		});
		advanceOilDrumFireAnimation({
			health: { currentHealth: 30, maxHealth: 100 },
			sprite,
			deltaSeconds: 1 / DEFAULT_OIL_DRUM_FIRE_ANIMATION_FPS,
		});

		expect((sprite.material as THREE.SpriteMaterial).map).toBe(frameTextures[2]);
	});
});
