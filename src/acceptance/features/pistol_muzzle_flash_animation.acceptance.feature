Feature: Pistol muzzle flash animation
  As a player
  I want a short muzzle flash animation on my weapon each time I fire
  So that firing feels responsive and visually satisfying

  Background:
    Given the weapon HUD is initialized with the pistol fire frame assets
      | frame | asset                                 |
      | idle  | src/assets/pistol_fire_frames/00_idle.png  |
      | flash | src/assets/pistol_fire_frames/01_flash.png |
      | fade  | src/assets/pistol_fire_frames/02_fade.png  |

  Scenario: Weapon HUD shows the idle frame before any shot is fired
    When the game starts and no shot has been fired
    Then the weapon HUD image displays the idle frame

  Scenario: Firing a shot plays the muzzle flash frame sequence
    When the player fires a shot
    Then the weapon HUD image immediately displays the flash frame
    And after 60 milliseconds the weapon HUD image displays the fade frame
    And after a further 60 milliseconds the weapon HUD image returns to the idle frame

  Scenario: Firing again mid-animation restarts the flash sequence
    Given the player fired a shot 60 milliseconds ago and the fade frame is displayed
    When the player fires another shot
    Then the weapon HUD image immediately displays the flash frame again
    And the sequence proceeds flash, fade, idle with fresh 60 millisecond timings

  Scenario: Muzzle flash plays alongside the existing recoil effect
    When the player fires a shot
    Then the weapon HUD recoil animation is triggered
    And the muzzle flash frame sequence is triggered for the same shot

  Scenario: Muzzle flash frames receive background transparency cleanup
    When a muzzle flash frame image finishes loading
    Then its near-neutral bright background pixels are made transparent
    Using the same cleanup rules as the weapon HUD base image

  Scenario: Missing flash frame assets degrade gracefully
    Given a muzzle flash frame asset fails to load
    When the player fires a shot
    Then the weapon HUD continues to display without throwing errors
    And a warning is logged about the failed muzzle flash asset
