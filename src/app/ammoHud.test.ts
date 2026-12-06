import { describe, expect, it } from 'vitest';
import {
	AMMO_HUD_CLASS,
	AMMO_HUD_ID,
	DEFAULT_AMMO_HUD_TEXT,
	initializeAmmoHud,
} from './ammoHud';

function createFakeElement(tagName: string) {
	const classes = new Set<string>();
	return {
		tagName: tagName.toUpperCase(),
		id: '',
		textContent: '',
		classList: {
			add: (name: string) => classes.add(name),
			contains: (name: string) => classes.has(name),
		},
	};
}

function createFakeDocument() {
	const elementsById = new Map<string, ReturnType<typeof createFakeElement>>();
	const appended: ReturnType<typeof createFakeElement>[] = [];
	return {
		documentLike: {
			getElementById: (id: string) => elementsById.get(id) ?? null,
			createElement: (tagName: string) => createFakeElement(tagName),
			body: {
				appendChild: (element: ReturnType<typeof createFakeElement>) => {
					appended.push(element);
					elementsById.set(element.id, element);
				},
			},
		} as unknown as Document,
		elementsById,
		appended,
	};
}

describe('ammo HUD', () => {
	it('creates the ammo HUD element with the default full-magazine text', () => {
		const { documentLike } = createFakeDocument();
		const result = initializeAmmoHud({ documentLike });
		expect(result?.root.id).toBe(AMMO_HUD_ID);
		expect(result?.root.classList.contains(AMMO_HUD_CLASS)).toBe(true);
		expect(result?.root.textContent).toBe(DEFAULT_AMMO_HUD_TEXT);
		expect(DEFAULT_AMMO_HUD_TEXT).toBe('Ammo: 6/6');
	});

	it('applies the provided ammo text', () => {
		const { documentLike } = createFakeDocument();
		const result = initializeAmmoHud({ documentLike, text: 'Ammo: 4/6' });
		expect(result?.root.textContent).toBe('Ammo: 4/6');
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
