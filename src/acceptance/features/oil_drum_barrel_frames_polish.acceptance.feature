# Approved by user on 2026-12-06. Do not modify without explicit user permission.
Feature: Barrel visual state, scale, and explosion timing polish
  As a player
  I want the barrel to present clear state transitions and correct explosion timing
  So that visuals and audio feel consistent and readable in gameplay

  # Defaulted implementation assumptions approved by user:
  # - Barrel starts with no visible flames using barrel_000.png.
  # - Barrel scale is doubled for both rendered sprite size and collision footprint.
  # - Explosion sound is triggered just before explosion animation ends.
  # - Fire/explosion animated sequence ends at barrel_081.png.
  # - After explosion, the barrel remains on barrel_081.png and is non-interactive.

  Scenario: Barrel starts idle with no flames
    Given a barrel is spawned in default visual state
    When the first render frame is presented
    Then the barrel shows barrel_frames/barrel_000.png
    And no burning flame overlay is visible

  Scenario: Barrel flames appear only after entering damaged state
    Given a barrel is in default visual state
    When the barrel health transitions into the damaged fire-eligible range
    Then flame animation frames are displayed
    And flames were not shown before that transition

  Scenario: Barrel uses doubled size profile
    Given a barrel is spawned
    When barrel transform and collision are initialized
    Then the rendered barrel width and height are doubled from previous default
    And the barrel collision footprint is doubled from previous default
    And collider radius and height match the rendered sprite width and height profile

  Scenario: Explosion audio starts just before explosion animation ends
    Given a barrel is playing explosion animation frames
    When playback reaches the penultimate explosion frame
    Then explosion audio is triggered on that same frame
    And explosion audio is triggered once per explosion sequence

  Scenario: Exploded barrel persists and remains non-interactive
    Given a barrel has reached the final explosion frame
    When subsequent render updates continue
    Then the displayed frame remains barrel_frames/barrel_081.png
    And the barrel does not restart earlier animation frames
    And the barrel remains non-interactive
