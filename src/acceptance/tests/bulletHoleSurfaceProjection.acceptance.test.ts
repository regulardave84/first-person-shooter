import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { stepProjectiles, type Projectile } from '../../fpsRuntime';
import { createBulletHoleManager } from '../../app/bulletHoles';

function createProjectile(params: {
	id: number;
	head: { x: number; y: number; z: number };
	direction: { x: number; y: number; z: number };
	speed: number;
}): Projectile {
	return {
		id: params.id,
		head: params.head,
		direction: params.direction,
		speed: params.speed,
		length: 0.35,
		color: 0xffffff,
	};
}

describe('Acceptance: Bullet holes adhere to struck world surfaces', () => {
	it('Wall impact bullet hole is aligned to wall surface', () => {
		const scene = new THREE.Scene();
		const manager = createBulletHoleManager({
			scene,
			textureLoader: { load: vi.fn(() => new THREE.Texture()) },
		});
		const wallCollider = {
			min: { x: -0.5, y: 0, z: -1.5 },
			max: { x: 0.5, y: 2.5, z: -0.5 },
			kind: 'wall' as const,
		};
		const stepped = stepProjectiles({
			projectiles: [
				createProjectile({
					id: 1,
					head: { x: 0, y: 1.6, z: 1 },
					direction: { x: 0, y: 0, z: -1 },
					speed: 3,
				}),
			],
			dt: 1,
			worldColliders: [wallCollider],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		const impact = stepped.impacts[0];
		expect(impact.colliderKind).toBe('wall');
		expect(impact.normal).toEqual({ x: 0, y: 0, z: 1 });

		const hole = manager.recordImpact({
			colliderKind: impact.colliderKind,
			point: impact.point,
			normal: impact.normal,
		});

		expect(hole).toBeInstanceOf(THREE.Mesh);
		const mesh = hole as THREE.Mesh;
		const forward = new THREE.Vector3(0, 0, 1)
			.applyQuaternion(mesh.quaternion)
			.normalize();
		expect(forward.x).toBeCloseTo(0);
		expect(forward.y).toBeCloseTo(0);
		expect(forward.z).toBeCloseTo(1);
		expect(mesh.position.z).toBeGreaterThan(impact.point.z);
	});

	it('Floor impact bullet hole is aligned to floor surface', () => {
		const scene = new THREE.Scene();
		const manager = createBulletHoleManager({
			scene,
			textureLoader: { load: vi.fn(() => new THREE.Texture()) },
		});
		const floorCollider = {
			min: { x: -5, y: -0.2, z: -5 },
			max: { x: 5, y: 0.2, z: 5 },
			kind: 'floor' as const,
		};
		const stepped = stepProjectiles({
			projectiles: [
				createProjectile({
					id: 2,
					head: { x: 0, y: 1, z: 0 },
					direction: { x: 0, y: -1, z: 0 },
					speed: 2,
				}),
			],
			dt: 1,
			worldColliders: [floorCollider],
			entityColliders: [],
		});

		expect(stepped.impacts).toHaveLength(1);
		const impact = stepped.impacts[0];
		expect(impact.colliderKind).toBe('floor');
		expect(impact.normal).toEqual({ x: 0, y: 1, z: 0 });

		const hole = manager.recordImpact({
			colliderKind: impact.colliderKind,
			point: impact.point,
			normal: impact.normal,
		});

		expect(hole).toBeInstanceOf(THREE.Mesh);
		const mesh = hole as THREE.Mesh;
		const forward = new THREE.Vector3(0, 0, 1)
			.applyQuaternion(mesh.quaternion)
			.normalize();
		expect(forward.x).toBeCloseTo(0);
		expect(forward.y).toBeCloseTo(1);
		expect(forward.z).toBeCloseTo(0);
		expect(mesh.position.y).toBeGreaterThan(impact.point.y);
	});

	it('Entity impacts do not create bullet holes', () => {
		const scene = new THREE.Scene();
		const manager = createBulletHoleManager({
			scene,
			textureLoader: { load: vi.fn(() => new THREE.Texture()) },
		});

		const hole = manager.recordImpact({
			colliderKind: 'entity',
			point: { x: 1, y: 1, z: 1 },
			normal: { x: 1, y: 0, z: 0 },
		});

		expect(hole).toBeNull();
		expect(manager.getActiveBulletHoleCount()).toBe(0);
	});

	it('Bullet holes remain until evicted by max-count FIFO policy', () => {
		const scene = new THREE.Scene();
		const manager = createBulletHoleManager({
			scene,
			textureLoader: { load: vi.fn(() => new THREE.Texture()) },
			maxBulletHoles: 2,
		});

		const first = manager.recordImpact({
			colliderKind: 'wall',
			point: { x: 0, y: 1, z: 0 },
			normal: { x: 0, y: 0, z: 1 },
		});
		const second = manager.recordImpact({
			colliderKind: 'floor',
			point: { x: 1, y: 0, z: 1 },
			normal: { x: 0, y: 1, z: 0 },
		});

		expect(manager.getActiveBulletHoleCount()).toBe(2);
		expect(scene.children).toContain(first as THREE.Object3D);
		expect(scene.children).toContain(second as THREE.Object3D);

		const third = manager.recordImpact({
			colliderKind: 'wall',
			point: { x: 2, y: 1, z: 2 },
			normal: { x: -1, y: 0, z: 0 },
		});

		expect(manager.getActiveBulletHoleCount()).toBe(2);
		expect(scene.children).not.toContain(first as THREE.Object3D);
		expect(scene.children).toContain(second as THREE.Object3D);
		expect(scene.children).toContain(third as THREE.Object3D);
	});
});
