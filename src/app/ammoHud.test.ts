import { describe, expect, it } from 'vitest';
import {
	AMMO_HUD_CLASS,
	AMMO_HUD_HIDDEN_CLASS,
	AMMO_HUD_ID,
	AMMO_HUD_ICON_ID,
	AMMO_HUD_RELOADING_ID,
	AMMO_HUD_VALUE_ID,
	DEFAULT_AMMO_HUD_TEXT,
	DEFAULT_HUD_RELOADING_ANIMATION_FPS,
	DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS,
	initializeAmmoHud,
} from './ammoHud';

type FakeElement = {
	tagName: string;
	id: string;
	textContent: string;
	children: FakeElement[];
	src: string;
	alt: string;
	decoding: 'async' | 'auto' | 'sync';
	appendChild: (element: FakeElement) => FakeElement;
	setAttribute: (name: string, value: string) => void;
	getAttribute: (name: string) => string | null;
	classList: {
		add: (name: string) => void;
		remove: (name: string) => void;
		contains: (name: string) => boolean;
	};
};

function createFakeElement(tagName: string): FakeElement {
	const classes = new Set<string>();
	const attributes = new Map<string, string>();

	const fakeElement: FakeElement = {
		tagName: tagName.toUpperCase(),
		id: '',
		textContent: '',
		children: [],
		src: '',
		alt: '',
		decoding: 'auto' as const,
		appendChild: (element) => {
			fakeElement.children.push(element);
			return element;
		},
		setAttribute: (name: string, value: string) => {
			attributes.set(name, value);
		},
		getAttribute: (name: string) => attributes.get(name) ?? null,
		classList: {
			add: (...names: string[]) => names.forEach((name) => classes.add(name)),
			remove: (...names: string[]) =>
				names.forEach((name) => classes.delete(name)),
			contains: (name: string) => classes.has(name),
		},
	};

	return fakeElement;
}

function createFakeDocument() {
	const elementsById = new Map<string, FakeElement>();
	const appended: FakeElement[] = [];
	return {
		documentLike: {
			getElementById: (id: string) => elementsById.get(id) ?? null,
			createElement: (tagName: string) => createFakeElement(tagName),
			body: {
				appendChild: (element: FakeElement) => {
					appended.push(element);
					elementsById.set(element.id, element);
				},
			},
		} as unknown as Document,
		elementsById,
		appended,
	};
}

function initializeAmmoHudOrThrow(config: Parameters<typeof initializeAmmoHud>[0]) {
	const result = initializeAmmoHud(config);
	expect(result).not.toBeNull();
	if (!result) {
		throw new Error('Expected ammo HUD to initialize');
	}
	return result;
}

describe('ammo HUD', () => {
	it('creates the ammo HUD element with icon and value presentation', () => {
		const { documentLike } = createFakeDocument();
		const result = initializeAmmoHud({ documentLike });
		expect(result?.root.id).toBe(AMMO_HUD_ID);
		expect(result?.root.classList.contains(AMMO_HUD_CLASS)).toBe(true);
		expect(result?.icon.id).toBe(AMMO_HUD_ICON_ID);
		expect(result?.value.id).toBe(AMMO_HUD_VALUE_ID);
		expect(result?.value.textContent).toBe('6/6');
		expect(result?.reloadingImage.id).toBe(AMMO_HUD_RELOADING_ID);
		expect(result?.reloadingImage.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(
			true,
		);
		expect(DEFAULT_AMMO_HUD_TEXT).toBe('Ammo: 6/6');
	});

	it('applies the provided ammo text as value-only presentation', () => {
		const { documentLike } = createFakeDocument();
		const result = initializeAmmoHud({ documentLike, text: 'Ammo: 4/6' });
		expect(result?.value.textContent).toBe('4/6');
	});

	it('shows the reloading animation instead of static reloading text', () => {
		const { documentLike } = createFakeDocument();
		const scheduled: Array<{ callback: () => void; delayMs: number }> = [];
		const result = initializeAmmoHud({
			documentLike,
			scheduleTimeout: (callback, delayMs) => {
				scheduled.push({ callback, delayMs });
				return scheduled.length;
			},
			cancelTimeout: () => {},
		});

		result?.setText('RELOADING');
		expect(result?.icon.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(false);
		expect(result?.value.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(true);
		expect(result?.reloadingImage.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(
			false,
		);
		expect(result?.reloadingImage.src).toBe(
			DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS[0],
		);
		expect(scheduled.length).toBeGreaterThan(0);

		scheduled[0]?.callback();
		expect(result?.reloadingImage.src).toBe(
			DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS[1],
		);
	});

	it('returns to ammo icon and value once reloading ends', () => {
		const { documentLike } = createFakeDocument();
		const result = initializeAmmoHud({ documentLike, text: 'RELOADING' });

		result?.setText('Ammo: 6/6');

		expect(result?.icon.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(false);
		expect(result?.value.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(false);
		expect(result?.value.textContent).toBe('6/6');
		expect(result?.reloadingImage.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(
			true,
		);
	});

	it('exports 24 reloading frame assets from 00 to 23', () => {
		expect(DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS).toHaveLength(24);
		expect(DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS[0]).toContain(
			'hud_reloading_00',
		);
		expect(DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS[23]).toContain(
			'hud_reloading_23',
		);
	});

	it('trims and parses ammo text, keeping non-prefixed text unchanged', () => {
		const { documentLike } = createFakeDocument();
		const result = initializeAmmoHudOrThrow({ documentLike });

		result?.setText('  Ammo:   3/6  ');
		expect(result.value.textContent).toBe('3/6');

		result?.setText('xAmmo: 3/6');
		expect(result.value.textContent).toBe('xAmmo: 3/6');

		result?.setText('Ammo:');
		expect(result.value.textContent).toBe('Ammo:');

		result?.setText(' RELOADING ');
		expect(result.reloadingImage.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(
			false,
		);
		expect(result.icon.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(false);
	});

	it('uses custom icon URL and schedules reloading frames with fps timing', () => {
		const { documentLike } = createFakeDocument();
		const scheduled: Array<{ callback: () => void; delayMs: number }> = [];
		const result = initializeAmmoHud({
			documentLike,
			iconAssetUrl: '/custom-ammo.png',
			reloadingAnimationFps: 20,
			scheduleTimeout: (callback, delayMs) => {
				scheduled.push({ callback, delayMs });
				return scheduled.length;
			},
			cancelTimeout: () => {},
		});

		expect(result?.icon.src).toBe('/custom-ammo.png');
		result?.setText('RELOADING');
		expect(scheduled[0]?.delayMs).toBe(50);
	});

	it('falls back to default fps and cancels animation when exiting reload', () => {
		const { documentLike } = createFakeDocument();
		const canceled: unknown[] = [];
		const result = initializeAmmoHud({
			documentLike,
			reloadingAnimationFps: 0,
			scheduleTimeout: () => 777,
			cancelTimeout: (handle) => {
				canceled.push(handle);
			},
		});

		result?.setText('RELOADING');
		result?.setText('Ammo: 6/6');
		expect(canceled).toContain(777);

		const fallbackFrameMs = 1000 / DEFAULT_HUD_RELOADING_ANIMATION_FPS;
		const scheduled: number[] = [];
		initializeAmmoHud({
			documentLike,
			reloadingAnimationFps: -5,
			scheduleTimeout: (_callback, delayMs) => {
				scheduled.push(delayMs);
				return 1;
			},
			cancelTimeout: () => {},
		})?.setText('RELOADING');
		expect(scheduled[0]).toBe(fallbackFrameMs);
	});

	it('reuses an existing ammo HUD element', () => {
		const fake = createFakeDocument();
		const existing = createFakeElement('div');
		existing.id = AMMO_HUD_ID;
		fake.elementsById.set(AMMO_HUD_ID, existing);

		const result = initializeAmmoHud({ documentLike: fake.documentLike });
		expect(result?.root).toBe(existing);
		expect(fake.appended).toHaveLength(0);
	});

	it('returns null without a document body', () => {
		const documentLike = {
			getElementById: () => null,
			createElement: () => createFakeElement('div'),
			body: null,
		} as unknown as Document;
		expect(initializeAmmoHud({ documentLike })).toBeNull();
	});
});
