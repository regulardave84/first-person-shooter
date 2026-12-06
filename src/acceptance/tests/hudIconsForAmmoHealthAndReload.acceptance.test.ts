import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
	AMMO_HUD_HIDDEN_CLASS,
	DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS,
	initializeAmmoHud,
} from '../../app/ammoHud';
import { initializeHealthHud } from '../../app/healthHud';

const STYLE_PATH = fileURLToPath(new URL('../../style.css', import.meta.url));

type FakeElement = {
	id: string;
	tagName: string;
	classList: {
		add: (...tokens: string[]) => void;
		remove: (...tokens: string[]) => void;
		contains: (token: string) => boolean;
	};
	children: FakeElement[];
	attributes: Map<string, string>;
	textContent: string;
	src: string;
	alt: string;
	decoding: 'async' | 'auto' | 'sync';
	appendChild: (child: FakeElement) => FakeElement;
	setAttribute: (name: string, value: string) => void;
	removeAttribute: (name: string) => void;
	getAttribute: (name: string) => string | null;
};

type FakeDocument = {
	body: FakeElement;
	createElement: (tagName: string) => FakeElement;
	getElementById: (id: string) => FakeElement | null;
};

function createFakeClassList(initial?: string[]) {
	const classes = new Set(initial ?? []);
	return {
		add: (...tokens: string[]) => {
			for (const token of tokens) {
				classes.add(token);
			}
		},
		remove: (...tokens: string[]) => {
			for (const token of tokens) {
				classes.delete(token);
			}
		},
		contains: (token: string) => classes.has(token),
	};
}

function createFakeDocument(): FakeDocument {
	const elementById = new Map<string, FakeElement>();

	function registerElement(element: FakeElement): void {
		if (element.id) {
			elementById.set(element.id, element);
		}
	}

	function createElement(tagName: string): FakeElement {
		const attributes = new Map<string, string>();
		const element: FakeElement = {
			id: '',
			tagName: tagName.toUpperCase(),
			classList: createFakeClassList(),
			children: [],
			attributes,
			textContent: '',
			src: '',
			alt: '',
			decoding: 'auto',
			appendChild: (child: FakeElement) => {
				element.children.push(child);
				registerElement(child);
				return child;
			},
			setAttribute: (name: string, value: string) => {
				attributes.set(name, value);
				if (name === 'id') {
					element.id = value;
					registerElement(element);
				}
			},
			removeAttribute: (name: string) => {
				attributes.delete(name);
			},
			getAttribute: (name: string) => attributes.get(name) ?? null,
		};

		return element;
	}

	const body = createElement('body');
	return {
		body,
		createElement,
		getElementById: (id: string) => elementById.get(id) ?? null,
	};
}

describe('Acceptance: HUD icons for ammo, health, and reloading state', () => {
	it('Scenario: Ammo HUD label uses the ammo icon', () => {
		const fakeDocument = createFakeDocument();
		const ammoHud = initializeAmmoHud({
			documentLike: fakeDocument as unknown as Document,
			text: 'Ammo: 4/6',
		});

		expect(ammoHud).not.toBeNull();
		expect(ammoHud?.icon.src).toContain('hud_ammo.png');
		expect(ammoHud?.value.textContent).toBe('4/6');
	});

	it('Scenario: Health HUD label uses the health icon', () => {
		const fakeDocument = createFakeDocument();
		const healthHud = initializeHealthHud({
			documentLike: fakeDocument as unknown as Document,
			text: 'Health: 73',
		});

		expect(healthHud).not.toBeNull();
		expect(healthHud?.icon.src).toContain('hud_health.png');
		expect(healthHud?.value.textContent).toBe('73');
	});

	it('Scenario: HUD ammo and health icon/value size is doubled', () => {
		const styles = readFileSync(STYLE_PATH, 'utf8');

		expect(styles).toContain('.ammo-hud');
		expect(styles).toContain('.health-hud');
		expect(styles).toContain('font-size: 2rem;');
		expect(styles).toContain('min-height: 48px;');
		expect(styles).toContain('height: 48px;');
	});

	it('Scenario: Reloading state uses animated reload HUD frames', () => {
		const fakeDocument = createFakeDocument();
		const scheduled: Array<{ callback: () => void }> = [];
		const ammoHud = initializeAmmoHud({
			documentLike: fakeDocument as unknown as Document,
			scheduleTimeout: (callback) => {
				scheduled.push({ callback });
				return scheduled.length;
			},
			cancelTimeout: () => {},
		});
		ammoHud?.setText('RELOADING');

		expect(ammoHud?.icon.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(false);
		expect(ammoHud?.value.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(true);
		expect(ammoHud?.reloadingImage.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(
			false,
		);
		expect(ammoHud?.reloadingImage.src).toBe(
			DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS[0],
		);
		expect(scheduled.length).toBeGreaterThan(0);
	});

	it('Scenario: Reloading animation is removed when reload completes', () => {
		const fakeDocument = createFakeDocument();
		const ammoHud = initializeAmmoHud({
			documentLike: fakeDocument as unknown as Document,
			text: 'RELOADING',
		});

		ammoHud?.setText('Ammo: 6/6');

		expect(ammoHud?.reloadingImage.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(
			true,
		);
		expect(ammoHud?.value.classList.contains(AMMO_HUD_HIDDEN_CLASS)).toBe(false);
		expect(ammoHud?.value.textContent).toBe('6/6');
	});
});
