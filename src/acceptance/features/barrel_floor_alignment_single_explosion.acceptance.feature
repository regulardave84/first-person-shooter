# Approved by user on 2026-12-06. Do not modify without explicit user permission.
Feature: Barrel floor alignment and single explosion playback
  As a player
  I want the barrel to rest visibly on the floor and explode exactly once
  So that the destruction sequence looks grounded and plays cleanly

  # Defaulted implementation assumptions (user approved defaults):
  # - Barrel spawn Y is raised so the sprite's visible bottom rests just above the floor (y = 0).
  # - The unified barrel frame sequence is split: fire loop uses frames barrel_001..barrel_054,
  #   explosion plays frames barrel_055..barrel_081 exactly once.
  # - While burning, the fire loop never displays explosion frames (055+).
  # - On destruction, explosion playback starts at barrel_055 (no reset to frame 001).
  # - Explosion sound triggers when frame barrel_055 is first displayed, once per explosion.
  # - After the final frame (barrel_081) the barrel stays destroyed and non-interactive.

  Scenario: Barrel sprite bottom rests just above the floor
    Given a barrel is spawned relative to the player start position
    When the barrel sprite transform is initialized
    Then the sprite's visible bottom edge is at or slightly above floor height zero
    And the movement collider base matches the floor-aligned position

  Scenario: Fire loop excludes explosion frames
    Given a barrel is in the fire-eligible health range
    When the fire animation advances well beyond one full loop duration
    Then only frames barrel_001 through barrel_054 are ever displayed
    And the loop wraps back to barrel_001 without showing barrel_055 or later

  Scenario: Explosion plays once starting at frame 055
    Given a burning barrel's health reaches zero
    When the explosion animation advances to completion
    Then playback starts at frame barrel_055
    And frames advance once through barrel_081 without repeating
    And the final displayed frame remains barrel_081

  Scenario: Explosion sound triggers at frame 055 exactly once
    Given a barrel transitions into the exploding state
    When frame barrel_055 is first displayed
    Then the explosion sound cue is reached at that frame
    And the cue does not retrigger on later frames or after completion

  Scenario: Destroyed barrel does not replay the explosion
    Given a barrel has completed its explosion animation
    When subsequent render updates continue
    Then no explosion frames are replayed
    And the barrel visual state remains destroyed
