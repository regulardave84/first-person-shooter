Feature: HUD icons for ammo, health, and reloading state
  As a player
  I want ammo and health labels to use icon graphics
  So that the HUD is more visual and less text-heavy

  Background:
    Given the gameplay HUD is visible

  Scenario: Ammo HUD label uses the ammo icon
    When the HUD is initialized
    Then the ammo label area displays the hud_ammo.png icon
    And the ammo value remains visible next to the icon
    And the ammo icon and value are rendered at twice the previous HUD size

  Scenario: Health HUD label uses the health icon
    When the HUD is initialized
    Then the health label area displays the hud_health.png icon
    And the health value remains visible next to the icon
    And the health icon and value are rendered at twice the previous HUD size

  Scenario: Reloading state uses animated reload HUD frames
    Given the pistol reload is in progress
    When the ammo HUD enters the reloading state
    Then the static reloading text is not shown
    And the hud_ammo.png icon remains visible to the left of the reload animation
    And the ammo label area displays the hud_reloading_frames animation
    And the animation loops while reload remains in progress

  Scenario: Reloading animation is removed when reload completes
    Given the ammo HUD is showing the hud_reloading_frames animation
    When the pistol reload completes
    Then the ammo label area stops showing the reload animation
    And the ammo label area returns to the hud_ammo.png icon
    And the ammo value reflects the reloaded magazine
