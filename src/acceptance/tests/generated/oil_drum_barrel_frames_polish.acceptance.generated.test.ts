import { describe, it } from 'vitest';
import { runScenario, type StepDefinitions } from '../../../specifier';

const stepDefinitions: StepDefinitions = {
	'Given a barrel is spawned in default visual state': async (context) => {
		void context;
	},
	'When the first render frame is presented': async (context) => {
		void context;
	},
	'Then the barrel shows barrel_frames/barrel_000.png': async (context) => {
		void context;
	},
	'And no burning flame overlay is visible': async (context) => {
		void context;
	},
	'Given a barrel is in default visual state': async (context) => {
		void context;
	},
	'When the barrel health transitions into the damaged fire-eligible range': async (
		context,
	) => {
		void context;
	},
	'Then flame animation frames are displayed': async (context) => {
		void context;
	},
	'And flames were not shown before that transition': async (context) => {
		void context;
	},
	'Given a barrel is spawned': async (context) => {
		void context;
	},
	'When barrel transform and collision are initialized': async (context) => {
		void context;
	},
	'Then the rendered barrel width and height are doubled from previous default': async (
		context,
	) => {
		void context;
	},
	'And the barrel collision footprint is doubled from previous default': async (
		context,
	) => {
		void context;
	},
	'And collider radius and height match the rendered sprite width and height profile':
		async (context) => {
			void context;
		},
	'Given a barrel is playing explosion animation frames': async (
		context,
	) => {
		void context;
	},
	'When playback reaches the penultimate explosion frame': async (context) => {
		void context;
	},
	'Then explosion audio is triggered on that same frame': async (context) => {
		void context;
	},
	'And explosion audio is triggered once per explosion sequence': async (
		context,
	) => {
		void context;
	},
	'Given a barrel has reached the final explosion frame': async (
		context,
	) => {
		void context;
	},
	'When subsequent render updates continue': async (context) => {
		void context;
	},
	'Then the displayed frame remains barrel_frames/barrel_081.png': async (
		context,
	) => {
		void context;
	},
	'And the barrel does not restart earlier animation frames': async (context) => {
		void context;
	},
	'And the barrel remains non-interactive': async (context) => {
		void context;
	},
};

describe('Acceptance: Barrel visual state, scale, and explosion timing polish', () => {
	const Barrel_starts_idle_with_no_flames_steps = [
		{ keyword: 'Given', text: 'a barrel is spawned in default visual state' },
		{ keyword: 'When', text: 'the first render frame is presented' },
		{
			keyword: 'Then',
			text: 'the barrel shows barrel_frames/barrel_000.png',
		},
		{
			keyword: 'And',
			text: 'no burning flame overlay is visible',
		},
	] as const;

	it('Barrel starts idle with no flames', async () => {
		await runScenario(
			Barrel_starts_idle_with_no_flames_steps,
			stepDefinitions,
			{},
		);
	});

	const Barrel_flames_appear_only_after_entering_damaged_state_steps = [
		{
			keyword: 'Given',
			text: 'a barrel is in default visual state',
		},
		{
			keyword: 'When',
			text: 'the barrel health transitions into the damaged fire-eligible range',
		},
		{
			keyword: 'Then',
			text: 'flame animation frames are displayed',
		},
		{
			keyword: 'And',
			text: 'flames were not shown before that transition',
		},
	] as const;

	it('Barrel flames appear only after entering damaged state', async () => {
		await runScenario(
			Barrel_flames_appear_only_after_entering_damaged_state_steps,
			stepDefinitions,
			{},
		);
	});

	const Barrel_uses_doubled_size_profile_steps = [
		{
			keyword: 'Given',
			text: 'a barrel is spawned',
		},
		{
			keyword: 'When',
			text: 'barrel transform and collision are initialized',
		},
		{
			keyword: 'Then',
			text: 'the rendered barrel width and height are doubled from previous default',
		},
		{
			keyword: 'And',
			text: 'the barrel collision footprint is doubled from previous default',
		},
		{
			keyword: 'And',
			text: 'collider radius and height match the rendered sprite width and height profile',
		},
	] as const;

	it('Barrel uses doubled size profile', async () => {
		await runScenario(
			Barrel_uses_doubled_size_profile_steps,
			stepDefinitions,
			{},
		);
	});

	const Explosion_audio_starts_just_before_explosion_animation_ends_steps = [
		{
			keyword: 'Given',
			text: 'a barrel is playing explosion animation frames',
		},
		{
			keyword: 'When',
			text: 'playback reaches the penultimate explosion frame',
		},
		{
			keyword: 'Then',
			text: 'explosion audio is triggered on that same frame',
		},
		{
			keyword: 'And',
			text: 'explosion audio is triggered once per explosion sequence',
		},
	] as const;

	it('Explosion audio starts just before explosion animation ends', async () => {
		await runScenario(
			Explosion_audio_starts_just_before_explosion_animation_ends_steps,
			stepDefinitions,
			{},
		);
	});

	const Exploded_barrel_persists_and_remains_non_interactive_steps = [
		{
			keyword: 'Given',
			text: 'a barrel has reached the final explosion frame',
		},
		{ keyword: 'When', text: 'subsequent render updates continue' },
		{
			keyword: 'Then',
			text: 'the displayed frame remains barrel_frames/barrel_081.png',
		},
		{
			keyword: 'And',
			text: 'the barrel does not restart earlier animation frames',
		},
		{ keyword: 'And', text: 'the barrel remains non-interactive' },
	] as const;

	it('Exploded barrel persists and remains non-interactive', async () => {
		await runScenario(
			Exploded_barrel_persists_and_remains_non_interactive_steps,
			stepDefinitions,
			{},
		);
	});
});
