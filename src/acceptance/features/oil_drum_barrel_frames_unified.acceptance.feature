# Approved by user on 2026-12-06. Do not modify without explicit user permission.
Feature: Oil drum uses unified barrel frame animation sequence
  As a player
  I want the oil drum burn/explosion visual to use the new barrel frame sequence
  So that the full effect looks smoother and more cohesive

  # Defaulted implementation assumptions approved by user:
  # - New source frames are in src/assets/barrel_frames.
  # - Pre-explosion and explosion visuals use one shared ordered frame set.
  # - Frame order is lexical filename order.
  # - Animation cadence is adjusted to fit the longer sequence.
  # - Final state still transitions to oil_drum_destroyed.png.
  # - Scope is animation asset wiring/timing only (no gameplay/audio/collision changes).

  Scenario: Fire-eligible oil drum starts unified barrel frame sequence
    Given an oil drum has entered the fire-eligible health range
    When its visual state updates to burning/exploding animation mode
    Then frame textures are loaded from barrel_frames in lexical order
    And the first frame in that ordered sequence is displayed

  Scenario: Unified barrel frame sequence advances with adjusted cadence
    Given an oil drum is playing the unified barrel frame sequence
    When render updates progress over time
    Then displayed frames advance according to the adjusted FPS cadence
    And the sequence progresses through lexical frame order without missing loaded frames

  Scenario: Sequence completion transitions to destroyed sprite
    Given an oil drum is playing the unified barrel frame sequence
    When playback advances past the final available frame
    Then the oil drum visual becomes oil_drum_destroyed.png
    And the oil drum visual state remains destroyed

  Scenario: Missing frame files do not break sequence playback
    Given one or more barrel_frames assets fail to load
    When unified sequence playback runs
    Then playback continues using successfully loaded frames in lexical order
    And completion still transitions to oil_drum_destroyed.png
