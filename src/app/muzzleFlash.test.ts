import { describe, expect, it, vi } from 'vitest';
import {
	DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS,
	MUZZLE_FLASH_FRAME_DURATION_MS,
	MUZZLE_FLASH_FRAME_ORDER,
	createMuzzleFlashController,
	type MuzzleFlashFrameName,
} from './muzzleFlash';
import { WEAPON_HUD_BACKGROUND_CLEANED_ATTR } from './weaponHud';

type FakeImage = {
	tagName: string;
	src: string;
	decoding: string;
	naturalWidth: number;
	naturalHeight: number;
	attributes: Map<string, string>;
	setAttribute: (name: string, value: string) => void;
	getAttribute: (name: string) => string | null;
	removeAttribute: (name: string) => void;
	onload: null | (() => void);
	onerror: null | (() => void);
};

function createFakeImage(): FakeImage {
	const attributes = new Map<string, string>();
	return {
		tagName: 'IMG',
		src: '',
		decoding: 'auto',
		naturalWidth: 0,
		naturalHeight: 0,
		attributes,
		setAttribute: (name, value) => {
			attributes.set(name, value);
		},
		getAttribute: (name) => attributes.get(name) ?? null,
		removeAttribute: (name) => {
			attributes.delete(name);
		},
		onload: null,
		onerror: null,
	};
}

function createFakeDocument(): {
	documentLike: Document;
	createdImages: FakeImage[];
} {
	const createdImages: FakeImage[] = [];
	const documentLike = {
		createElement: (tagName: string) => {
			if (tagName === 'img') {
				const image = createFakeImage();
				createdImages.push(image);
				return image;
			}
			return { tagName: tagName.toUpperCase(), getContext: undefined };
		},
	} as unknown as Document;
	return { documentLike, createdImages };
}

type ScheduledCall = { callback: () => void; delayMs: number; id: number };

function createManualScheduler(): {
	scheduleTimeout: (callback: () => void, delayMs: number) => unknown;
	cancelTimeout: (handle: unknown) => void;
	runAll: () => void;
	pending: () => ScheduledCall[];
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
		runAll: () => {
			const toRun = [...scheduled].sort((a, b) => a.delayMs - b.delayMs);
			scheduled = [];
			for (const entry of toRun) {
				entry.callback();
			}
		},
		pending: () => [...scheduled],
	};
}

function createController(overrides?: {
	image?: FakeImage | null;
}): {
	image: FakeImage;
	scheduler: ReturnType<typeof createManualScheduler>;
	controller: ReturnType<typeof createMuzzleFlashController>;
	warn: ReturnType<typeof vi.fn>;
	createdImages: FakeImage[];
} {
	const image = overrides?.image === undefined ? createFakeImage() : overrides.image;
	const { documentLike, createdImages } = createFakeDocument();
	const scheduler = createManualScheduler();
	const warn = vi.fn();
	const controller = createMuzzleFlashController({
		image: (image as unknown as HTMLImageElement) ?? null,
		documentLike,
		scheduleTimeout: scheduler.scheduleTimeout,
		cancelTimeout: scheduler.cancelTimeout,
		logger: { warn },
	});
	return {
		image: image as FakeImage,
		scheduler,
		controller,
		warn,
		createdImages,
	};
}

describe('muzzle flash frame assets', () => {
	it('defines assets for the idle, flash, and fade frames', () => {
		const frameNames: MuzzleFlashFrameName[] = ['idle', 'flash', 'fade'];
		for (const frameName of frameNames) {
			expect(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS[frameName]).toContain(
				'pistol_fire_frames',
			);
		}
		expect(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.idle).toContain('00_idle');
		expect(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.flash).toContain('01_flash');
		expect(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.fade).toContain('02_fade');
	});

	it('defines the frame order flash, fade, idle at 60ms per frame', () => {
		expect([...MUZZLE_FLASH_FRAME_ORDER]).toEqual(['flash', 'fade', 'idle']);
		expect(MUZZLE_FLASH_FRAME_DURATION_MS).toBe(60);
	});
});

describe('Scenario: Weapon HUD shows the idle frame before any shot is fired', () => {
	it('displays the idle frame on initialization', () => {
		const { image, controller } = createController();

		expect(controller.getCurrentFrame()).toBe('idle');
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.idle);
	});
});

describe('Scenario: Firing a shot plays the muzzle flash frame sequence', () => {
	it('shows flash immediately, then fade after 60ms, then idle after 120ms', () => {
		const { image, scheduler, controller } = createController();

		controller.trigger();
		expect(controller.getCurrentFrame()).toBe('flash');
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.flash);

		const pending = scheduler.pending();
		expect(pending.map((entry) => entry.delayMs)).toEqual([
			MUZZLE_FLASH_FRAME_DURATION_MS,
			MUZZLE_FLASH_FRAME_DURATION_MS * 2,
		]);

		pending[0].callback();
		expect(controller.getCurrentFrame()).toBe('fade');
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.fade);

		pending[1].callback();
		expect(controller.getCurrentFrame()).toBe('idle');
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.idle);
	});
});

describe('Scenario: Firing again mid-animation restarts the flash sequence', () => {
	it('cancels pending frame timers and restarts from the flash frame', () => {
		const { image, scheduler, controller } = createController();

		controller.trigger();
		const firstPending = scheduler.pending();
		firstPending[0].callback();
		scheduler.cancelTimeout(firstPending[0].id);
		expect(controller.getCurrentFrame()).toBe('fade');

		controller.trigger();
		expect(controller.getCurrentFrame()).toBe('flash');
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.flash);

		const pending = scheduler.pending();
		expect(pending).toHaveLength(2);
		expect(pending.map((entry) => entry.delayMs)).toEqual([
			MUZZLE_FLASH_FRAME_DURATION_MS,
			MUZZLE_FLASH_FRAME_DURATION_MS * 2,
		]);

		scheduler.runAll();
		expect(controller.getCurrentFrame()).toBe('idle');
	});
});

describe('Scenario: Reload cancels any in-flight muzzle flash animation', () => {
	it('reset cancels pending frame timers so no flash frame appears later', () => {
		const { scheduler, controller } = createController();

		controller.trigger();
		expect(controller.getCurrentFrame()).toBe('flash');
		expect(scheduler.pending()).toHaveLength(2);

		controller.reset();
		expect(controller.getCurrentFrame()).toBe('idle');
		expect(scheduler.pending()).toHaveLength(0);
	});
});

describe('Scenario: Muzzle flash frames receive background transparency cleanup', () => {
	it('preloads each frame image and marks the HUD image as cleaned when swapping', () => {
		const { image, controller, createdImages } = createController();

		expect(createdImages).toHaveLength(3);
		controller.trigger();
		expect(image.getAttribute(WEAPON_HUD_BACKGROUND_CLEANED_ATTR)).toBe(
			'true',
		);
	});

	it('refreshes the displayed frame when a cleaned source finishes loading', () => {
		const { image, createdImages } = createController();

		const idleFrame = createdImages.find((candidate) =>
			candidate.src.includes('00_idle'),
		);
		expect(idleFrame).toBeDefined();
		idleFrame!.src = 'data:image/png;base64,cleaned-idle';
		idleFrame!.setAttribute(WEAPON_HUD_BACKGROUND_CLEANED_ATTR, 'true');
		idleFrame!.onload?.();

		expect(image.src).toBe('data:image/png;base64,cleaned-idle');
	});
});

describe('Scenario: Missing flash frame assets degrade gracefully', () => {
	it('logs a warning when a frame asset fails to load and keeps working', () => {
		const { scheduler, controller, warn, createdImages } = createController();

		const flashFrame = createdImages.find((candidate) =>
			candidate.src.includes('01_flash'),
		);
		expect(flashFrame).toBeDefined();
		flashFrame!.onerror?.();

		expect(warn).toHaveBeenCalledWith(
			'weapon.hud.muzzleFlash.asset.load.failed',
			expect.objectContaining({ frameName: 'flash' }),
		);

		expect(() => {
			controller.trigger();
			scheduler.runAll();
		}).not.toThrow();
		expect(controller.getCurrentFrame()).toBe('idle');
	});

	it('handles a null HUD image without throwing', () => {
		const { scheduler, controller } = createController({ image: null });

		expect(() => {
			controller.trigger();
			scheduler.runAll();
		}).not.toThrow();
		expect(controller.getCurrentFrame()).toBe('idle');
	});
});

describe('hardening: timer bookkeeping and document resolution', () => {
	it('creates a working controller without an injected document', () => {
		const image = createFakeImage();
		const scheduler = createManualScheduler();

		const controller = createMuzzleFlashController({
			image: image as unknown as HTMLImageElement,
			scheduleTimeout: scheduler.scheduleTimeout,
			cancelTimeout: scheduler.cancelTimeout,
		});

		expect(controller.getCurrentFrame()).toBe('idle');
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.idle);
	});

	it('does not cancel any timeout on the first trigger', () => {
		const image = createFakeImage();
		const { documentLike } = createFakeDocument();
		const scheduler = createManualScheduler();
		const cancelTimeout = vi.fn(scheduler.cancelTimeout);

		const controller = createMuzzleFlashController({
			image: image as unknown as HTMLImageElement,
			documentLike,
			scheduleTimeout: scheduler.scheduleTimeout,
			cancelTimeout,
		});

		controller.trigger();
		expect(cancelTimeout).not.toHaveBeenCalled();
	});

	it('cancels exactly the previously scheduled timeout handles on re-trigger', () => {
		const image = createFakeImage();
		const { documentLike } = createFakeDocument();
		const scheduler = createManualScheduler();
		const cancelTimeout = vi.fn(scheduler.cancelTimeout);

		const controller = createMuzzleFlashController({
			image: image as unknown as HTMLImageElement,
			documentLike,
			scheduleTimeout: scheduler.scheduleTimeout,
			cancelTimeout,
		});

		controller.trigger();
		const firstHandles = scheduler.pending().map((entry) => entry.id);

		controller.trigger();
		expect(cancelTimeout.mock.calls.map((call) => call[0])).toEqual(
			firstHandles,
		);

		controller.trigger();
		expect(cancelTimeout).toHaveBeenCalledTimes(4);
	});
});
