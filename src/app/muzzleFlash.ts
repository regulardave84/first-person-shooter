import {
	WEAPON_HUD_BACKGROUND_CLEANED_ATTR,
	applyWeaponHudTransparencyCleanup,
	type WeaponHudLogger,
} from './weaponHud';

export const MUZZLE_FLASH_FRAME_DURATION_MS = 60;
export const MUZZLE_FLASH_FRAME_ORDER = ['flash', 'fade', 'idle'] as const;
export type MuzzleFlashFrameName = 'idle' | 'flash' | 'fade';

export const DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS: Record<
	MuzzleFlashFrameName,
	string
> = {
	idle: new URL('../assets/pistol_fire_frames/00_idle.png', import.meta.url)
		.href,
	flash: new URL('../assets/pistol_fire_frames/01_flash.png', import.meta.url)
		.href,
	fade: new URL('../assets/pistol_fire_frames/02_fade.png', import.meta.url)
		.href,
};

export type MuzzleFlashController = {
	trigger: () => void;
	reset: () => void;
	getCurrentFrame: () => MuzzleFlashFrameName;
};

type ScheduleTimeout = (callback: () => void, delayMs: number) => unknown;
type CancelTimeout = (handle: unknown) => void;

export type MuzzleFlashControllerConfig = {
	image: HTMLImageElement | null;
	documentLike?: Document;
	frameAssetUrls?: Record<MuzzleFlashFrameName, string>;
	frameDurationMs?: number;
	scheduleTimeout?: ScheduleTimeout;
	cancelTimeout?: CancelTimeout;
	logger?: WeaponHudLogger;
};

function resolveDocument(config: MuzzleFlashControllerConfig): Document | null {
	if (config.documentLike) {
		return config.documentLike;
	}

	if (typeof document === 'undefined') {
		return null;
	}

	return document;
}

function resolveScheduleTimeout(
	config: MuzzleFlashControllerConfig,
): ScheduleTimeout {
	return (
		config.scheduleTimeout ??
		((callback, delayMs) => setTimeout(callback, delayMs))
	);
}

function resolveCancelTimeout(
	config: MuzzleFlashControllerConfig,
): CancelTimeout {
	return (
		config.cancelTimeout ??
		((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))
	);
}

function preloadMuzzleFlashFrameSources(config: {
	activeDocument: Document | null;
	frameAssetUrls: Record<MuzzleFlashFrameName, string>;
	sources: Record<MuzzleFlashFrameName, string>;
	onSourceUpdated: (frameName: MuzzleFlashFrameName) => void;
	logger?: WeaponHudLogger;
}): void {
	if (!config.activeDocument) {
		return;
	}

	for (const frameName of Object.keys(
		config.frameAssetUrls,
	) as MuzzleFlashFrameName[]) {
		const assetUrl = config.frameAssetUrls[frameName];
		const frameImage = config.activeDocument.createElement(
			'img',
		) as HTMLImageElement;
		frameImage.decoding = 'async';
		frameImage.onload = () => {
			applyWeaponHudTransparencyCleanup({
				activeDocument: config.activeDocument as Document,
				image: frameImage,
				logger: config.logger,
			});
			config.sources[frameName] = frameImage.src;
			config.onSourceUpdated(frameName);
		};
		frameImage.onerror = () => {
			config.logger?.warn?.('weapon.hud.muzzleFlash.asset.load.failed', {
				frameName,
				assetUrl,
			});
		};
		frameImage.src = assetUrl;
	}
}

export function createMuzzleFlashController(
	config: MuzzleFlashControllerConfig,
): MuzzleFlashController {
	const frameAssetUrls =
		config.frameAssetUrls ?? DEFAULT_MUZZLE_FLASH_FRAME_ASSET_PATHS;
	const frameDurationMs =
		config.frameDurationMs ?? MUZZLE_FLASH_FRAME_DURATION_MS;
	const scheduleTimeout = resolveScheduleTimeout(config);
	const cancelTimeout = resolveCancelTimeout(config);
	const activeDocument = resolveDocument(config);
	const sources: Record<MuzzleFlashFrameName, string> = {
		...frameAssetUrls,
	};
	let currentFrame: MuzzleFlashFrameName = 'idle';
	let pendingTimeouts: unknown[] = [];

	function showFrame(frameName: MuzzleFlashFrameName): void {
		currentFrame = frameName;
		if (!config.image) {
			return;
		}

		config.image.setAttribute(WEAPON_HUD_BACKGROUND_CLEANED_ATTR, 'true');
		config.image.src = sources[frameName];
	}

	function cancelPendingTimeouts(): void {
		for (const handle of pendingTimeouts) {
			cancelTimeout(handle);
		}
		pendingTimeouts = [];
	}

	preloadMuzzleFlashFrameSources({
		activeDocument,
		frameAssetUrls,
		sources,
		onSourceUpdated: (frameName) => {
			if (frameName === currentFrame) {
				showFrame(frameName);
			}
		},
		logger: config.logger,
	});

	showFrame('idle');

	return {
		trigger: () => {
			cancelPendingTimeouts();
			showFrame('flash');
			pendingTimeouts.push(
				scheduleTimeout(() => showFrame('fade'), frameDurationMs),
				scheduleTimeout(() => showFrame('idle'), frameDurationMs * 2),
			);
		},
		reset: () => {
			cancelPendingTimeouts();
			currentFrame = 'idle';
		},
		getCurrentFrame: () => currentFrame,
	};
}
