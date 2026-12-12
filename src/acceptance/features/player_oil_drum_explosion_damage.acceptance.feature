Feature: Player takes damage from nearby oil drum explosions
  As a player
  I want exploding oil drums to hurt me when I am close
  So that explosion hazards are reflected in survival and HUD state

  # Defaulted implementation assumptions approved by user:
  # - Explosion damage is applied once at explosion trigger time.
  # - Explosion proximity uses the existing in-game barrel hazard radius behavior.
  # - Explosion damage stacks per nearby exploding oil drum in the same moment.
  # - Player health is clamped between 0 and max health.
  # - Health HUD value updates immediately after explosion damage is applied.

  Scenario: Nearby oil drum explosion reduces player health by 50 and updates HUD
    Given the player health is 100
    And the player is within explosion range of an oil drum that explodes
    When the oil drum explosion is processed
    Then the player health becomes 50
    And the health HUD displays 50

  Scenario: Player outside explosion range takes no damage and HUD does not change
    Given the player health is 100
    And the player is outside explosion range of all exploding oil drums
    When the oil drum explosion is processed
    Then the player health remains 100
    And the health HUD displays 100

  Scenario: Explosion damage cannot reduce player health below zero
    Given the player health is 30
    And the player is within explosion range of an oil drum that explodes
    When the oil drum explosion is processed
    Then the player health becomes 0
    And the health HUD displays 0
