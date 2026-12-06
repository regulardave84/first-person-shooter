import { describe, it } from 'vitest';
import { runScenario, type StepDefinitions } from '../../../specifier';

const stepDefinitions: StepDefinitions = {
	'Given the player fires a shot that intersects a solid wall': async (
		context,
	) => {
		void context;
	},
	'When the hit is resolved': async (context) => {
		void context;
	},
	'Then a bullet hole is created at the wall impact position': async (
		context,
	) => {
		void context;
	},
	'And the bullet hole plane normal matches the wall surface normal': async (
		context,
	) => {
		void context;
	},
	'And the bullet hole is offset slightly along the surface normal to prevent z-fighting':
		async (context) => {
			void context;
		},
	'Given the player fires a shot that intersects the floor': async (context) => {
		void context;
	},
	'Then a bullet hole is created at the floor impact position': async (context) => {
		void context;
	},
	'And the bullet hole plane normal matches the floor surface normal': async (
		context,
	) => {
		void context;
	},
	'Given the player fires a shot that intersects an entity collider': async (
		context,
	) => {
		void context;
	},
	'Then no bullet hole is created for that impact': async (context) => {
		void context;
	},
	'Given bullet holes are created on wall and floor impacts': async (context) => {
		void context;
	},
	'When the bullet hole count exceeds the configured maximum': async (context) => {
		void context;
	},
	'Then the oldest bullet holes are removed first': async (context) => {
		void context;
	},
	'And remaining bullet holes persist without timed fade or auto-despawn':
		async (context) => {
			void context;
		},
};

describe('Acceptance: Bullet holes adhere to struck world surfaces', () => {
	const Wall_impact_bullet_hole_is_aligned_to_wall_surface_steps = [
		{
			keyword: 'Given',
			text: 'the player fires a shot that intersects a solid wall',
		},
		{ keyword: 'When', text: 'the hit is resolved' },
		{
			keyword: 'Then',
			text: 'a bullet hole is created at the wall impact position',
		},
		{
			keyword: 'And',
			text: 'the bullet hole plane normal matches the wall surface normal',
		},
		{
			keyword: 'And',
			text: 'the bullet hole is offset slightly along the surface normal to prevent z-fighting',
		},
	] as const;

	it('Wall impact bullet hole is aligned to wall surface', async () => {
		await runScenario(
			Wall_impact_bullet_hole_is_aligned_to_wall_surface_steps,
			stepDefinitions,
			{},
		);
	});

	const Floor_impact_bullet_hole_is_aligned_to_floor_surface_steps = [
		{
			keyword: 'Given',
			text: 'the player fires a shot that intersects the floor',
		},
		{ keyword: 'When', text: 'the hit is resolved' },
		{
			keyword: 'Then',
			text: 'a bullet hole is created at the floor impact position',
		},
		{
			keyword: 'And',
			text: 'the bullet hole plane normal matches the floor surface normal',
		},
		{
			keyword: 'And',
			text: 'the bullet hole is offset slightly along the surface normal to prevent z-fighting',
		},
	] as const;

	it('Floor impact bullet hole is aligned to floor surface', async () => {
		await runScenario(
			Floor_impact_bullet_hole_is_aligned_to_floor_surface_steps,
			stepDefinitions,
			{},
		);
	});

	const Entity_impacts_do_not_create_bullet_holes_steps = [
		{
			keyword: 'Given',
			text: 'the player fires a shot that intersects an entity collider',
		},
		{ keyword: 'When', text: 'the hit is resolved' },
		{
			keyword: 'Then',
			text: 'no bullet hole is created for that impact',
		},
	] as const;

	it('Entity impacts do not create bullet holes', async () => {
		await runScenario(
			Entity_impacts_do_not_create_bullet_holes_steps,
			stepDefinitions,
			{},
		);
	});

	const Bullet_holes_remain_until_evicted_by_max_count_FIFO_policy_steps = [
		{
			keyword: 'Given',
			text: 'bullet holes are created on wall and floor impacts',
		},
		{
			keyword: 'When',
			text: 'the bullet hole count exceeds the configured maximum',
		},
		{
			keyword: 'Then',
			text: 'the oldest bullet holes are removed first',
		},
		{
			keyword: 'And',
			text: 'remaining bullet holes persist without timed fade or auto-despawn',
		},
	] as const;

	it('Bullet holes remain until evicted by max-count FIFO policy', async () => {
		await runScenario(
			Bullet_holes_remain_until_evicted_by_max_count_FIFO_policy_steps,
			stepDefinitions,
			{},
		);
	});
});
