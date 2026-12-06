import {
	bindHudRootTextContent,
	ensureHudIconElement,
	ensureHudRootElement,
	resolveHudDocument,
} from './hudDom';

export const HEALTH_HUD_ID = 'health-hud';
export const HEALTH_HUD_CLASS = 'health-hud';
export const HEALTH_HUD_ICON_ID = 'health-hud-icon';
export const HEALTH_HUD_ICON_CLASS = 'health-hud__icon';
export const HEALTH_HUD_VALUE_ID = 'health-hud-value';
export const HEALTH_HUD_VALUE_CLASS = 'health-hud__value';
export const DEFAULT_HEALTH_HUD_TEXT = 'Health: 100';
export const DEFAULT_HEALTH_HUD_ICON_ASSET_PATH = new URL(
	'../assets/hud_health.png',
	import.meta.url,
).href;

export type HealthHudInitializationResult = {
	root: HTMLElement;
	icon: HTMLImageElement;
	value: HTMLElement;
	setText: (text: string) => void;
};

function ensureIconElement(
	activeDocument: Document,
	root: HTMLElement,
	assetUrl: string,
): HTMLImageElement {
	return ensureHudIconElement({
		activeDocument,
		root,
		iconId: HEALTH_HUD_ICON_ID,
		iconClassName: HEALTH_HUD_ICON_CLASS,
		assetUrl,
	});
}

function ensureValueElement(
	activeDocument: Document,
	root: HTMLElement,
): HTMLElement {
	const existing = activeDocument.getElementById(HEALTH_HUD_VALUE_ID);
	if (existing) {
		existing.classList.add(HEALTH_HUD_VALUE_CLASS);
		return existing;
	}

	const value = activeDocument.createElement('span');
	value.id = HEALTH_HUD_VALUE_ID;
	value.classList.add(HEALTH_HUD_VALUE_CLASS);
	root.appendChild(value);
	return value;
}

function extractHealthValueText(text: string): string {
	const trimmed = text.trim();
	const withoutPrefix = trimmed.replace(/^health:\s*/i, '');
	return withoutPrefix.length > 0 ? withoutPrefix : trimmed;
}

export function initializeHealthHud(config?: {
	documentLike?: Document;
	text?: string;
	iconAssetUrl?: string;
}): HealthHudInitializationResult | null {
	const activeDocument = resolveHudDocument(config);
	if (!activeDocument) {
		return null;
	}

	const root = ensureHudRootElement({
		activeDocument,
		rootId: HEALTH_HUD_ID,
		rootClassName: HEALTH_HUD_CLASS,
	});
	if (!root) {
		return null;
	}

	const icon = ensureIconElement(
		activeDocument,
		root,
		config?.iconAssetUrl ?? DEFAULT_HEALTH_HUD_ICON_ASSET_PATH,
	);
	const value = ensureValueElement(activeDocument, root);

	let currentHudText = config?.text ?? DEFAULT_HEALTH_HUD_TEXT;
	const setText = (text: string): void => {
		currentHudText = text ?? DEFAULT_HEALTH_HUD_TEXT;
		value.textContent = extractHealthValueText(currentHudText);
	};

	bindHudRootTextContent({
		root,
		getText: () => currentHudText,
		setText,
	});

	setText(currentHudText);
	return { root, icon, value, setText };
}
