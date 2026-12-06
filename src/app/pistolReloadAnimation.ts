import {
	WEAPON_HUD_BACKGROUND_CLEANED_ATTR,
	applyWeaponHudTransparencyCleanup,
	type WeaponHudLogger,
} from './weaponHud';

export const PISTOL_RELOAD_FRAME_COUNT = 19;
export const PISTOL_RELOAD_ANIMATION_DURATION_MS = 1579;

function buildDefaultReloadFrameAssetPaths(): string[] {
	const paths: string[] = [];
	for (let index = 0; index < PISTOL_RELOAD_FRAME_COUNT; index += 1) {
		const frameName = `reload_${String(index).padStart(2, '0')}`;
		paths.push(
			new URL(
				`../assets/pistol_reload_frames/${frameName}.png`,
				import.meta.url,
			).href,
		);
	}
	return paths;
}

export const DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS: ReadonlyArray<string> =
	buildDefaultReloadFrameAssetPaths();

type ScheduleTimeout = (callback: () => void, delayMs: number) => unknown;
type CancelTimeout = (handle: unknown) => void;

export type PistolReloadAnimationController = {
	start: () => void;
	isPlaying: () => boolean;
	getCurrentFrameIndex: () => number;
};

export type PistolReloadAnimationConfig = {
	image: HTMLImageElement | null;
	documentLike?: Document;
	frameAssetUrls?: ReadonlyArray<string>;
	idleImageUrl?: string;
	animationDurationMs?: number;
	scheduleTimeout?: ScheduleTimeout;
	cancelTimeout?: CancelTimeout;
	logger?: WeaponHudLogger;
};

function resolveDocument(config: PistolReloadAnimationConfig): Document | null {
	if (config.documentLike) {
		return config.documentLike;
	}

	if (typeof document === 'undefined') {
		return null;
	}

	return document;
}

function resolveScheduleTimeout(
	config: PistolReloadAnimationConfig,
): ScheduleTimeout {
	return (
		config.scheduleTimeout ??
		((callback, delayMs) => setTimeout(callback, delayMs))
	);
}

function resolveCancelTimeout(
	config: PistolReloadAnimationConfig,
): CancelTimeout {
	return (
		config.cancelTimeout ??
		((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>))
	);
}

function preloadReloadFrameSources(config: {
	activeDocument: Document | null;
	frameAssetUrls: ReadonlyArray<string>;
	sources: string[];
	logger?: WeaponHudLogger;
}): void {
	if (!config.activeDocument) {
		return;
	}

	config.frameAssetUrls.forEach((assetUrl, frameIndex) => {
		const frameImage = config.activeDocument?.createElement(
			'img',
		) as HTMLImageElement;
		frameImage.decoding = 'async';
		frameImage.onload = () => {
			applyWeaponHudTransparencyCleanup({
				activeDocument: config.activeDocument as Document,
				image: frameImage,
				logger: config.logger,
			});
			config.sources[frameIndex] = frameImage.src;
		};
		frameImage.onerror = () => {
			config.logger?.warn?.('weapon.hud.reload.asset.load.failed', {
				frameIndex,
				assetUrl,
			});
		};
		frameImage.src = assetUrl;
	});
}

export function createPistolReloadAnimationController(
	config: PistolReloadAnimationConfig,
): PistolReloadAnimationController {
	const frameAssetUrls =
		config.frameAssetUrls ?? DEFAULT_PISTOL_RELOAD_FRAME_ASSET_PATHS;
	const animationDurationMs =
		config.animationDurationMs ?? PISTOL_RELOAD_ANIMATION_DURATION_MS;
	const frameDurationMs = animationDurationMs / frameAssetUrls.length;
	const scheduleTimeout = resolveScheduleTimeout(config);
	const cancelTimeout = resolveCancelTimeout(config);
	const activeDocument = resolveDocument(config);
	const sources: string[] = [...frameAssetUrls];
	let currentFrameIndex = -1;
	let playing = false;
	let restoreSrc: string | null = config.idleImageUrl ?? null;
	let pendingTimeouts: unknown[] = [];

	function showFrame(frameIndex: number): void {
		currentFrameIndex = frameIndex;
		if (!config.image) {
			return;
		}

		config.image.setAttribute(WEAPON_HUD_BACKGROUND_CLEANED_ATTR, 'true');
		config.image.src = sources[frameIndex];
	}

	function finishAnimation(): void {
		playing = false;
		currentFrameIndex = -1;
		if (config.image && restoreSrc !== null) {
			config.image.src = restoreSrc;
		}
	}

	function cancelPendingTimeouts(): void {
		for (const handle of pendingTimeouts) {
			cancelTimeout(handle);
		}
		pendingTimeouts = [];
	}

	preloadReloadFrameSources({
		activeDocument,
		frameAssetUrls,
		sources,
		logger: config.logger,
	});

	return {
		start: () => {
			cancelPendingTimeouts();
			playing = true;
			if (restoreSrc === null) {
				restoreSrc = config.image?.src ?? null;
			}
			showFrame(0);
			for (
				let frameIndex = 1;
				frameIndex < frameAssetUrls.length;
				frameIndex += 1
			) {
				pendingTimeouts.push(
					scheduleTimeout(
						() => showFrame(frameIndex),
						frameIndex * frameDurationMs,
					),
				);
			}
			pendingTimeouts.push(
				scheduleTimeout(() => finishAnimation(), animationDurationMs),
			);
		},
		isPlaying: () => playing,
		getCurrentFrameIndex: () => currentFrameIndex,
	};
}
