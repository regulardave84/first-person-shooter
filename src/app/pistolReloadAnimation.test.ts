import { describe, expect, it } from 'vitest';
import {
	DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS,
	PISTOL_RELOAD_ANIMATION_DURATION_MS,
	PISTOL_RELOAD_FRAME_COUNT,
	createPistolReloadAnimationController,
} from './pistolReloadAnimation';

type ScheduledCall = { callback: () => void; delayMs: number; id: number };

function createManualScheduler(): {
	scheduleTimeout: (callback: () => void, delayMs: number) => unknown;
	cancelTimeout: (handle: unknown) => void;
	advanceTo: (delayMs: number) => void;
} {
	let nextId = 1;
	let scheduled: ScheduledCall[] = [];
	return {
		scheduleTimeout: (callback, delayMs) => {
			const id = nextId++;
			scheduled.push({ callback, delayMs, id });
			return id;
		},
		cancelTimeout: (handle) => {
			scheduled = scheduled.filter((entry) => entry.id !== handle);
		},
		advanceTo: (delayMs) => {
			const due = scheduled.filter((entry) => entry.delayMs <= delayMs);
			scheduled = scheduled.filter((entry) => entry.delayMs > delayMs);
			for (const entry of due.sort((a, b) => a.delayMs - b.delayMs)) {
				entry.callback();
			}
		},
	};
}

function createFakeImage(initialSrc = 'idle.png'): HTMLImageElement {
	const attributes = new Map<string, string>();
	return {
		tagName: 'IMG',
		src: initialSrc,
		decoding: 'auto',
		setAttribute: (name: string, value: string) => {
			attributes.set(name, value);
		},
		getAttribute: (name: string) => attributes.get(name) ?? null,
		onload: null,
		onerror: null,
	} as unknown as HTMLImageElement;
}

function createController(frameUrls?: string[]) {
	const image = createFakeImage();
	const scheduler = createManualScheduler();
	const controller = createPistolReloadAnimationController({
		image,
		frameAssetUrls: frameUrls,
		scheduleTimeout: scheduler.scheduleTimeout,
		cancelTimeout: scheduler.cancelTimeout,
	});
	return { image, scheduler, controller };
}

describe('pistol reload animation controller', () => {
	it('exposes 19 reload frame asset paths in order', () => {
		expect(DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS).toHaveLength(
			PISTOL_RELOAD_FRAME_COUNT,
		);
		expect(DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS[0]).toContain(
			'reload_00',
		);
		expect(DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS[18]).toContain(
			'reload_18',
		);
	});

	it('matches the pistol reload sound duration', () => {
		expect(PISTOL_RELOAD_ANIMATION_DURATION_MS).toBe(1579);
	});

	it('plays all frames in order across the animation duration', () => {
		const frames = DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS.slice();
		const { image, scheduler, controller } = createController([...frames]);

		controller.start();
		expect(controller.isPlaying()).toBe(true);
		expect(controller.getCurrentFrameIndex()).toBe(0);
		expect(image.src).toBe(frames[0]);

		const frameDuration =
			PISTOL_RELOAD_ANIMATION_DURATION_MS / frames.length;
		for (let frameIndex = 1; frameIndex < frames.length; frameIndex += 1) {
			scheduler.advanceTo(frameIndex * frameDuration);
			expect(controller.getCurrentFrameIndex()).toBe(frameIndex);
			expect(image.src).toBe(frames[frameIndex]);
		}
	});

	it('restores the pre-reload weapon image after the animation finishes', () => {
		const { image, scheduler, controller } = createController([
			'a.png',
			'b.png',
		]);
		image.src = 'weapon-idle.png';

		controller.start();
		scheduler.advanceTo(PISTOL_RELOAD_ANIMATION_DURATION_MS);

		expect(controller.isPlaying()).toBe(false);
		expect(controller.getCurrentFrameIndex()).toBe(-1);
		expect(image.src).toBe('weapon-idle.png');
	});

	it('restores the configured idle image even when a muzzle flash frame was showing', () => {
		const image = createFakeImage('flash-frame.png');
		const scheduler = createManualScheduler();
		const controller = createPistolReloadAnimationController({
			image,
			frameAssetUrls: ['a.png', 'b.png'],
			idleImageUrl: 'idle.png',
			scheduleTimeout: scheduler.scheduleTimeout,
			cancelTimeout: scheduler.cancelTimeout,
		});

		controller.start();
		scheduler.advanceTo(PISTOL_RELOAD_ANIMATION_DURATION_MS);

		expect(image.src).toBe('idle.png');
	});

	it('restarting cancels pending frames from the previous run', () => {
		const { scheduler, controller } = createController(['a.png', 'b.png']);

		controller.start();
		controller.start();
		scheduler.advanceTo(PISTOL_RELOAD_ANIMATION_DURATION_MS * 2);

		expect(controller.isPlaying()).toBe(false);
	});

	it('tolerates a missing image element', () => {
		const scheduler = createManualScheduler();
		const controller = createPistolReloadAnimationController({
			image: null,
			frameAssetUrls: ['a.png', 'b.png'],
			scheduleTimeout: scheduler.scheduleTimeout,
			cancelTimeout: scheduler.cancelTimeout,
		});

		controller.start();
		scheduler.advanceTo(PISTOL_RELOAD_ANIMATION_DURATION_MS);
		expect(controller.isPlaying()).toBe(false);
	});
});
