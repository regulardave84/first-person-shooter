import * as THREE from 'three';

export const DEFAULT_BULLET_HOLE_TEXTURE_ASSET_PATH = new URL(
	'../assets/bullet_hole.png',
	import.meta.url,
).href;
export const DEFAULT_BULLET_HOLE_WORLD_SIZE = 0.35;
export const DEFAULT_BULLET_HOLE_MAX_COUNT = 100;
export const DEFAULT_BULLET_HOLE_SURFACE_OFFSET = 0.01;

export type BulletHoleImpactKind = 'wall' | 'floor' | 'ceiling' | 'entity';

export type BulletHolePoint = {
	x: number;
	y: number;
	z: number;
};

export type BulletHoleImpact = {
	colliderKind: BulletHoleImpactKind;
	point: BulletHolePoint;
	normal?: BulletHolePoint;
};

export type BulletHoleManager = {
	recordImpact: (impact: BulletHoleImpact) => THREE.Mesh | null;
	getActiveBulletHoleCount: () => number;
};

type BulletHoleLogger = {
	warn?: (event: string, context?: Record<string, unknown>) => void;
};

type BulletHoleTextureLoaderLike = {
	load: (
		url: string,
		onLoad?: (texture: THREE.Texture) => void,
		onProgress?: (event: ProgressEvent<EventTarget>) => void,
		onError?: (err: unknown) => void,
	) => THREE.Texture;
};

type ManagedBulletHole = {
	mesh: THREE.Mesh;
};

function createBulletHoleTexture(
	textureLoader: BulletHoleTextureLoaderLike,
	assetUrl: string,
	logger?: BulletHoleLogger,
): THREE.Texture {
	return textureLoader.load(
		assetUrl,
		(texture) => {
			texture.colorSpace = THREE.SRGBColorSpace;
			texture.wrapS = THREE.ClampToEdgeWrapping;
			texture.wrapT = THREE.ClampToEdgeWrapping;
			texture.needsUpdate = true;
		},
		undefined,
		(error) => {
			logger?.warn?.('bullet.hole.asset.load.failed', {
				assetUrl,
				error:
					error instanceof Error
						? error.message
						: typeof error === 'string'
							? error
							: 'unknown',
			});
		},
	);
}

function shouldCreateBulletHole(kind: BulletHoleImpactKind): boolean {
	return kind === 'wall' || kind === 'floor';
}

function normalizeNormal(normal: BulletHolePoint): THREE.Vector3 {
	const candidate = new THREE.Vector3(normal.x, normal.y, normal.z);
	if (candidate.lengthSq() === 0) {
		return new THREE.Vector3(0, 0, 1);
	}
	return candidate.normalize();
}

function resolveSurfaceNormal(impact: BulletHoleImpact): THREE.Vector3 {
	if (impact.normal) {
		return normalizeNormal(impact.normal);
	}

	if (impact.colliderKind === 'floor') {
		return new THREE.Vector3(0, 1, 0);
	}

	return new THREE.Vector3(0, 0, 1);
}

function resolveWorldPosition(impact: BulletHoleImpact): THREE.Vector3 {
	const normal = resolveSurfaceNormal(impact);
	return new THREE.Vector3(impact.point.x, impact.point.y, impact.point.z).add(
		normal.multiplyScalar(DEFAULT_BULLET_HOLE_SURFACE_OFFSET),
	);
}

function orientBulletHoleMesh(mesh: THREE.Mesh, impact: BulletHoleImpact): void {
	const forward = new THREE.Vector3(0, 0, 1);
	const normal = resolveSurfaceNormal(impact);
	mesh.quaternion.setFromUnitVectors(forward, normal);
}

function placeBulletHoleMesh(params: {
	mesh: THREE.Mesh;
	impact: BulletHoleImpact;
	worldPosition: THREE.Vector3;
	scene: THREE.Scene;
}): void {
	const { mesh, impact, worldPosition, scene } = params;
	orientBulletHoleMesh(mesh, impact);
	mesh.position.copy(worldPosition);
	scene.add(mesh);
}

export function createBulletHoleManager(params: {
	scene: THREE.Scene;
	textureLoader?: BulletHoleTextureLoaderLike;
	assetUrl?: string;
	size?: number;
	maxBulletHoles?: number;
	logger?: BulletHoleLogger;
}): BulletHoleManager {
	const textureLoader = params.textureLoader ?? new THREE.TextureLoader();
	const bulletHoleTexture = createBulletHoleTexture(
		textureLoader,
		params.assetUrl ?? DEFAULT_BULLET_HOLE_TEXTURE_ASSET_PATH,
		params.logger,
	);
	const size = params.size ?? DEFAULT_BULLET_HOLE_WORLD_SIZE;
	const maxBulletHoles = params.maxBulletHoles ?? DEFAULT_BULLET_HOLE_MAX_COUNT;
	const activeBulletHoles: ManagedBulletHole[] = [];
	const bulletHoleMaterial = new THREE.MeshBasicMaterial({
		map: bulletHoleTexture,
		transparent: true,
		depthWrite: false,
	});
	const bulletHoleGeometry = new THREE.PlaneGeometry(size, size);

	function removeOldestIfNeeded(): void {
		while (activeBulletHoles.length > maxBulletHoles) {
			const oldest = activeBulletHoles.shift();
			if (!oldest?.mesh.parent) {
				continue;
			}
			oldest.mesh.parent.remove(oldest.mesh);
		}
	}

	return {
		recordImpact: (impact) => {
			if (!shouldCreateBulletHole(impact.colliderKind)) {
				return null;
			}

			const mesh = new THREE.Mesh(bulletHoleGeometry, bulletHoleMaterial);
			placeBulletHoleMesh({
				mesh,
				impact,
				worldPosition: resolveWorldPosition(impact),
				scene: params.scene,
			});

			activeBulletHoles.push({ mesh });
			removeOldestIfNeeded();

			return mesh;
		},
		getActiveBulletHoleCount: () => activeBulletHoles.length,
	};
}
