# Approved by user on 2026-12-06. Do not modify without explicit user permission.
Feature: Destroyed oil drum becomes non-interactive
  As a player
  I want destroyed oil drums to stop blocking gameplay interaction
  So that post-explosion traversal and collision behavior stays consistent

  Scenario: Destroyed oil drum keeps same movement collider after health reaches zero
    Given an oil drum has current health 35 and max health 100
    And oil drum bullet damage is configured as 35
    And the oil drum has a movement collider registered before destruction
    When a player bullet hits the oil drum once
    Then the oil drum current health becomes 0
    And the oil drum movement collider remains registered
    And the oil drum movement collider dimensions and position are unchanged

  Scenario: Destroyed oil drum can be excluded from movement-collision checks
    Given an oil drum is destroyed and remains in the scene
    When movement resolves with the destroyed oil drum omitted from entity colliders
    Then traversal toward the destroyed oil drum position is not blocked
    And traversal is blocked only if the destroyed oil drum collider is still explicitly registered

  Scenario: Destroyed oil drum no longer participates in projectile collision interactions
    Given an oil drum is destroyed and remains in the scene
    When active projectiles are stepped for collision checks
    Then the destroyed oil drum is excluded from projectile entity colliders
    And the destroyed oil drum receives no additional bullet damage
