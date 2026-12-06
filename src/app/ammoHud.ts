export const AMMO_HUD_ID = 'ammo-hud';
export const AMMO_HUD_CLASS = 'ammo-hud';
export const DEFAULT_AMMO_HUD_TEXT = 'Ammo: 6/6';

export type AmmoHudInitializationResult = {
	root: HTMLElement;
};

function resolveDocument(config?: {
	documentLike?: Document;
}): Document | null {
	if (config?.documentLike) {
		return config.documentLike;
	}

	if (typeof document === 'undefined') {
		return null;
	}

	return document;
}

function ensureRootElement(activeDocument: Document): HTMLElement | null {
	const existing = activeDocument.getElementById(AMMO_HUD_ID);
	if (existing) {
		existing.classList.add(AMMO_HUD_CLASS);
		return existing;
	}

	if (!activeDocument.body) {
		return null;
	}

	const root = activeDocument.createElement('div');
	root.id = AMMO_HUD_ID;
	root.classList.add(AMMO_HUD_CLASS);
	activeDocument.body.appendChild(root);
	return root;
}

export function initializeAmmoHud(config?: {
	documentLike?: Document;
	text?: string;
}): AmmoHudInitializationResult | null {
	const activeDocument = resolveDocument(config);
	if (!activeDocument) {
		return null;
	}

	const root = ensureRootElement(activeDocument);
	if (!root) {
		return null;
	}

	root.textContent = config?.text ?? DEFAULT_AMMO_HUD_TEXT;
	return { root };
}
