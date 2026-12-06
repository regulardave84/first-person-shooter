import {
	bindHudRootTextContent,
	ensureHudIconElement,
	ensureHudRootElement,
	resolveHudDocument,
	toImageElement,
} from './hudDom';

export const AMMO_HUD_ID = 'ammo-hud';
export const AMMO_HUD_CLASS = 'ammo-hud';
export const AMMO_HUD_ICON_ID = 'ammo-hud-icon';
export const AMMO_HUD_ICON_CLASS = 'ammo-hud__icon';
export const AMMO_HUD_VALUE_ID = 'ammo-hud-value';
export const AMMO_HUD_VALUE_CLASS = 'ammo-hud__value';
export const AMMO_HUD_RELOADING_ID = 'ammo-hud-reloading';
export const AMMO_HUD_RELOADING_CLASS = 'ammo-hud__reloading';
export const AMMO_HUD_HIDDEN_CLASS = 'ammo-hud__hidden';
export const DEFAULT_AMMO_HUD_TEXT = 'Ammo: 6/6';
export const DEFAULT_AMMO_HUD_ICON_ASSET_PATH = new URL(
	'../assets/hud_ammo.png',
	import.meta.url,
).href;
export const HUD_RELOADING_FRAME_COUNT = 24;
export const DEFAULT_HUD_RELOADING_ANIMATION_FPS = 12;

type ScheduleTimeout = (callback: () => void, delayMs: number) => unknown;
type CancelTimeout = (handle: unknown) => void;

export type AmmoHudInitializationResult = {
	root: HTMLElement;
	icon: HTMLImageElement;
	value: HTMLElement;
	reloadingImage: HTMLImageElement;
	setText: (text: string) => void;
	dispose: () => void;
};

function buildDefaultHudReloadingFrameAssetPaths(): string[] {
	const paths: string[] = [];
	for (let index = 0; index < HUD_RELOADING_FRAME_COUNT; index += 1) {
		const frameName = `hud_reloading_${String(index).padStart(2, '0')}`;
		paths.push(
			new URL(
				`../assets/hud_reloading_frames/${frameName}.png`,
				import.meta.url,
			).href,
		);
	}
	return paths;
}

export const DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS: ReadonlyArray<string> =
	buildDefaultHudReloadingFrameAssetPaths();

function ensureIconElement(
	activeDocument: Document,
	root: HTMLElement,
	assetUrl: string,
): HTMLImageElement {
	return ensureHudIconElement({
		activeDocument,
		root,
		iconId: AMMO_HUD_ICON_ID,
		iconClassName: AMMO_HUD_ICON_CLASS,
		assetUrl,
	});
}

function ensureValueElement(
	activeDocument: Document,
	root: HTMLElement,
): HTMLElement {
	const existing = activeDocument.getElementById(AMMO_HUD_VALUE_ID);
	if (existing) {
		existing.classList.add(AMMO_HUD_VALUE_CLASS);
		return existing;
	}

	const value = activeDocument.createElement('span');
	value.id = AMMO_HUD_VALUE_ID;
	value.classList.add(AMMO_HUD_VALUE_CLASS);
	root.appendChild(value);
	return value;
}

function ensureReloadingImageElement(
	activeDocument: Document,
	root: HTMLElement,
): HTMLImageElement {
	const existing = toImageElement(
		activeDocument.getElementById(AMMO_HUD_RELOADING_ID),
	);
	if (existing) {
		existing.classList.add(AMMO_HUD_RELOADING_CLASS, AMMO_HUD_HIDDEN_CLASS);
		existing.alt = '';
		existing.decoding = 'async';
		return existing;
	}

	const reloadingImage = activeDocument.createElement('img');
	reloadingImage.id = AMMO_HUD_RELOADING_ID;
	reloadingImage.classList.add(AMMO_HUD_RELOADING_CLASS, AMMO_HUD_HIDDEN_CLASS);
	reloadingImage.alt = '';
	reloadingImage.decoding = 'async';
	root.appendChild(reloadingImage);
	return reloadingImage;
}

function resolveScheduleTimeout(config?: {
	scheduleTimeout?: ScheduleTimeout;
}): ScheduleTimeout {
	return (
		config?.scheduleTimeout ??
		((callback, delayMs) => setTimeout(callback, delayMs))
	);
}

function resolveCancelTimeout(config?: {
	cancelTimeout?: CancelTimeout;
}): CancelTimeout {
	return (
		config?.cancelTimeout ??
		((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))
	);
}

function extractAmmoValueText(text: string): string {
	const trimmed = text.trim();
	const withoutPrefix = trimmed.replace(/^ammo:\s*/i, '');
	return withoutPrefix.length > 0 ? withoutPrefix : trimmed;
}

function isReloadingText(text: string): boolean {
	return text.trim().toUpperCase() === 'RELOADING';
}

function resolveReloadingAnimationFps(
	reloadingAnimationFps: number | undefined,
): number {
	if (reloadingAnimationFps && reloadingAnimationFps > 0) {
		return reloadingAnimationFps;
	}

	return DEFAULT_HUD_RELOADING_ANIMATION_FPS;
}

function createAmmoHudStateController(config: {
	icon: HTMLImageElement;
	value: HTMLElement;
	reloadingImage: HTMLImageElement;
	reloadingFrameAssetUrls: ReadonlyArray<string>;
	reloadingAnimationFps?: number;
	scheduleTimeout: ScheduleTimeout;
	cancelTimeout: CancelTimeout;
}): { setText: (text: string) => void; dispose: () => void } {
	const safeReloadingFps = resolveReloadingAnimationFps(
		config.reloadingAnimationFps,
	);
	const frameDurationMs = 1000 / safeReloadingFps;
	let reloadingTimerHandle: unknown | null = null;
	let reloadingFrameIndex = 0;
	let isReloading = false;

	const stopReloadingAnimation = (): void => {
		if (reloadingTimerHandle === null) {
			return;
		}
		config.cancelTimeout(reloadingTimerHandle);
		reloadingTimerHandle = null;
	};

	const advanceReloadingFrame = (): void => {
		if (!isReloading || config.reloadingFrameAssetUrls.length === 0) {
			reloadingTimerHandle = null;
			return;
		}

		reloadingFrameIndex =
			(reloadingFrameIndex + 1) % config.reloadingFrameAssetUrls.length;
		config.reloadingImage.src =
			config.reloadingFrameAssetUrls[reloadingFrameIndex] ?? '';
		reloadingTimerHandle = config.scheduleTimeout(
			advanceReloadingFrame,
			frameDurationMs,
		);
	};

	const startReloadingAnimation = (): void => {
		if (config.reloadingFrameAssetUrls.length === 0) {
			return;
		}
		if (reloadingTimerHandle !== null) {
			return;
		}

		reloadingFrameIndex = 0;
		config.reloadingImage.src = config.reloadingFrameAssetUrls[reloadingFrameIndex] ?? '';
		reloadingTimerHandle = config.scheduleTimeout(
			advanceReloadingFrame,
			frameDurationMs,
		);
	};

	const setText = (text: string): void => {
		const ammoText = text ?? DEFAULT_AMMO_HUD_TEXT;
		const shouldShowReloading = isReloadingText(ammoText);
		isReloading = shouldShowReloading;

		if (shouldShowReloading) {
			config.icon.classList.remove(AMMO_HUD_HIDDEN_CLASS);
			config.value.classList.add(AMMO_HUD_HIDDEN_CLASS);
			config.reloadingImage.classList.remove(AMMO_HUD_HIDDEN_CLASS);
			startReloadingAnimation();
			return;
		}

		stopReloadingAnimation();
		config.reloadingImage.classList.add(AMMO_HUD_HIDDEN_CLASS);
		config.icon.classList.remove(AMMO_HUD_HIDDEN_CLASS);
		config.value.classList.remove(AMMO_HUD_HIDDEN_CLASS);
		config.value.textContent = extractAmmoValueText(ammoText);
	};

	return {
		setText,
		dispose: () => {
			isReloading = false;
			stopReloadingAnimation();
		},
	};
}

function resolveAmmoHudRuntimeConfig(config?: {
	iconAssetUrl?: string;
	reloadingFrameAssetUrls?: ReadonlyArray<string>;
	reloadingAnimationFps?: number;
	scheduleTimeout?: ScheduleTimeout;
	cancelTimeout?: CancelTimeout;
}): {
	iconAssetUrl: string;
	reloadingFrameAssetUrls: ReadonlyArray<string>;
	reloadingAnimationFps: number | undefined;
	scheduleTimeout: ScheduleTimeout;
	cancelTimeout: CancelTimeout;
} {
	return {
		iconAssetUrl: config?.iconAssetUrl ?? DEFAULT_AMMO_HUD_ICON_ASSET_PATH,
		reloadingFrameAssetUrls:
			config?.reloadingFrameAssetUrls ??
			DEFAULT_HUD_RELOADING_FRAME_ASSET_PATHS,
		reloadingAnimationFps: config?.reloadingAnimationFps,
		scheduleTimeout: resolveScheduleTimeout(config),
		cancelTimeout: resolveCancelTimeout(config),
	};
}

export function initializeAmmoHud(config?: {
	documentLike?: Document;
	text?: string;
	iconAssetUrl?: string;
	reloadingFrameAssetUrls?: ReadonlyArray<string>;
	reloadingAnimationFps?: number;
	scheduleTimeout?: ScheduleTimeout;
	cancelTimeout?: CancelTimeout;
}): AmmoHudInitializationResult | null {
	const activeDocument = resolveHudDocument(config);
	if (!activeDocument) {
		return null;
	}

	const root = ensureHudRootElement({
		activeDocument,
		rootId: AMMO_HUD_ID,
		rootClassName: AMMO_HUD_CLASS,
	});
	if (!root) {
		return null;
	}
	const runtimeConfig = resolveAmmoHudRuntimeConfig(config);

	const icon = ensureIconElement(activeDocument, root, runtimeConfig.iconAssetUrl);
	const value = ensureValueElement(activeDocument, root);
	const reloadingImage = ensureReloadingImageElement(activeDocument, root);
	const stateController = createAmmoHudStateController({
		icon,
		value,
		reloadingImage,
		reloadingFrameAssetUrls: runtimeConfig.reloadingFrameAssetUrls,
		reloadingAnimationFps: runtimeConfig.reloadingAnimationFps,
		scheduleTimeout: runtimeConfig.scheduleTimeout,
		cancelTimeout: runtimeConfig.cancelTimeout,
	});
	let currentHudText = config?.text ?? DEFAULT_AMMO_HUD_TEXT;
	const setText = (text: string): void => {
		currentHudText = text ?? DEFAULT_AMMO_HUD_TEXT;
		stateController.setText(currentHudText);
	};

	bindHudRootTextContent({
		root,
		getText: () => currentHudText,
		setText,
	});

	setText(currentHudText);

	return {
		root,
		icon,
		value,
		reloadingImage,
		setText,
		dispose: stateController.dispose,
	};
}
