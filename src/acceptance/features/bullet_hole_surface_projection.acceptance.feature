# Approved by user on 2026-12-06. Do not modify without explicit user permission.
Feature: Bullet holes adhere to struck world surfaces
  As a player
  I want bullet holes to be projected onto struck wall and floor surfaces
  So that impacts read as part of the 3D world instead of camera-facing sprites

  # Defaulted implementation assumptions approved by user:
  # - Scope is wall and floor impact visuals only.
  # - Ceiling and entity impacts do not create bullet holes.
  # - Bullet holes remain until evicted by the existing max-count FIFO policy.
  # - A small surface-normal offset is applied to prevent z-fighting.

  Scenario: Wall impact bullet hole is aligned to wall surface
    Given the player fires a shot that intersects a solid wall
    When the hit is resolved
    Then a bullet hole is created at the wall impact position
    And the bullet hole plane normal matches the wall surface normal
    And the bullet hole is offset slightly along the surface normal to prevent z-fighting

  Scenario: Floor impact bullet hole is aligned to floor surface
    Given the player fires a shot that intersects the floor
    When the hit is resolved
    Then a bullet hole is created at the floor impact position
    And the bullet hole plane normal matches the floor surface normal
    And the bullet hole is offset slightly along the surface normal to prevent z-fighting

  Scenario: Entity impacts do not create bullet holes
    Given the player fires a shot that intersects an entity collider
    When the hit is resolved
    Then no bullet hole is created for that impact

  Scenario: Bullet holes remain until evicted by max-count FIFO policy
    Given bullet holes are created on wall and floor impacts
    When the bullet hole count exceeds the configured maximum
    Then the oldest bullet holes are removed first
    And remaining bullet holes persist without timed fade or auto-despawn
