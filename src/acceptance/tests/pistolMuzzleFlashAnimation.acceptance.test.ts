import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
	DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS,
	MUZZLE_FLASH_FRAME_DURATION_MS,
	createMuzzleFlashController,
} from '../../app/muzzleFlash';
import {
	WEAPON_HUD_RECOIL_CLASS,
	triggerWeaponHudRecoil,
} from '../../app/weaponHud';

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

function createFakeImage(): HTMLImageElement {
	const attributes = new Map<string, string>();
	return {
		tagName: 'IMG',
		src: '',
		decoding: 'auto',
		setAttribute: (name: string, value: string) => {
			attributes.set(name, value);
		},
		getAttribute: (name: string) => attributes.get(name) ?? null,
		removeAttribute: (name: string) => {
			attributes.delete(name);
		},
		onload: null,
		onerror: null,
	} as unknown as HTMLImageElement;
}

function createFakeDocument(): Document {
	return {
		createElement: (tagName: string) => {
			if (tagName === 'img') {
				return createFakeImage();
			}
			return { tagName: tagName.toUpperCase() };
		},
	} as unknown as Document;
}

function createAcceptanceController(): {
	image: HTMLImageElement;
	scheduler: ReturnType<typeof createManualScheduler>;
	controller: ReturnType<typeof createMuzzleFlashController>;
} {
	const image = createFakeImage();
	const scheduler = createManualScheduler();
	const controller = createMuzzleFlashController({
		image,
		documentLike: createFakeDocument(),
		scheduleTimeout: scheduler.scheduleTimeout,
		cancelTimeout: scheduler.cancelTimeout,
	});
	return { image, scheduler, controller };
}

describe('Acceptance: Pistol muzzle flash animation', () => {
	it('Weapon HUD shows the idle frame before any shot is fired', () => {
		const { image, controller } = createAcceptanceController();

		expect(controller.getCurrentFrame()).toBe('idle');
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.idle);
	});

	it('Firing a shot plays the muzzle flash frame sequence', () => {
		const { image, scheduler, controller } = createAcceptanceController();

		controller.trigger();
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.flash);

		scheduler.advanceTo(MUZZLE_FLASH_FRAME_DURATION_MS);
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.fade);

		scheduler.advanceTo(MUZZLE_FLASH_FRAME_DURATION_MS * 2);
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.idle);
	});

	it('Firing again mid-animation restarts the flash sequence', () => {
		const { image, scheduler, controller } = createAcceptanceController();

		controller.trigger();
		scheduler.advanceTo(MUZZLE_FLASH_FRAME_DURATION_MS);
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.fade);

		controller.trigger();
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.flash);

		scheduler.advanceTo(MUZZLE_FLASH_FRAME_DURATION_MS);
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.fade);

		scheduler.advanceTo(MUZZLE_FLASH_FRAME_DURATION_MS * 2);
		expect(image.src).toBe(DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS.idle);
	});

	it('Muzzle flash plays alongside the existing recoil effect', () => {
		const { controller } = createAcceptanceController();
		const trigger = vi.spyOn(controller, 'trigger');

		const classes = new Set<string>();
		const root = {
			classList: {
				add: (token: string) => classes.add(token),
				remove: (token: string) => classes.delete(token),
				contains: (token: string) => classes.has(token),
			},
			clientWidth: 0,
		} as unknown as HTMLElement;

		triggerWeaponHudRecoil(root);
		controller.trigger();

		expect(classes.has(WEAPON_HUD_RECOIL_CLASS)).toBe(true);
		expect(trigger).toHaveBeenCalledTimes(1);
		expect(controller.getCurrentFrame()).toBe('flash');
	});

	it('Bootstrap wires the muzzle flash trigger into primary fire shots', () => {
		const bootstrapSource = readFileSync(
			resolve(__dirname, '../../app/bootstrap.ts'),
			'utf8',
		);
		expect(bootstrapSource).toContain('createMuzzleFlashController');
		expect(bootstrapSource).toMatch(
			/function processPrimaryFireShots[\s\S]*?muzzleFlash[\s\S]*?\.trigger\(\)/,
		);
	});

	it('Missing flash frame assets degrade gracefully', () => {
		const warn = vi.fn();
		const image = createFakeImage();
		const scheduler = createManualScheduler();
		const frameImages: HTMLImageElement[] = [];
		const documentLike = {
			createElement: (tagName: string) => {
				if (tagName === 'img') {
					const frameImage = createFakeImage();
					frameImages.push(frameImage);
					return frameImage;
				}
				return { tagName: tagName.toUpperCase() };
			},
		} as unknown as Document;

		const controller = createMuzzleFlashController({
			image,
			documentLike,
			scheduleTimeout: scheduler.scheduleTimeout,
			cancelTimeout: scheduler.cancelTimeout,
			logger: { warn },
		});

		(frameImages[0]?.onerror as unknown as () => void)?.();
		expect(warn).toHaveBeenCalledWith(
			'weapon.hud.muzzleFlash.asset.load.failed',
			expect.anything(),
		);

		expect(() => {
			controller.trigger();
			scheduler.advanceTo(MUZZLE_FLASH_FRAME_DURATION_MS * 2);
		}).not.toThrow();
	});
});
