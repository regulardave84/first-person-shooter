Feature: Pistol reload after six shots
  As a player
  I want the pistol to reload after firing six shots
  So that combat has a magazine-based firing rhythm

  Background:
    Given the player wields the pistol with a 6-round magazine
    And reserve ammo is infinite

  Scenario: Firing consumes magazine rounds
    Given the magazine has 6 rounds
    When the player fires one shot
    Then the magazine has 5 rounds remaining

  Scenario: Automatic reload starts after the sixth shot
    Given the magazine has 1 round
    When the player fires one shot
    Then the magazine has 0 rounds remaining
    And a reload starts automatically

  Scenario: Manual reload with the R key on a partial magazine
    Given the magazine has 3 rounds
    When the player presses the R key
    Then a reload starts

  Scenario: Manual reload is ignored when the magazine is full
    Given the magazine has 6 rounds
    When the player presses the R key
    Then no reload starts

  Scenario: Fire input is ignored while reloading
    Given a reload is in progress
    When the player attempts to fire
    Then no shot is fired
    And the magazine count does not change

  Scenario: Reload animation plays the pistol reload frames
    Given a reload is in progress
    Then the weapon HUD plays the 19 pistol reload frames in order from reload_00 to reload_18
    And the animation duration matches the pistol reload sound duration

  Scenario: Reload sound plays when a reload starts
    When a reload starts
    Then the pistol_reload.wav sound is played once

  Scenario: Reload completion refills the magazine and restores firing
    Given a reload is in progress
    When the reload animation finishes
    Then the magazine has 6 rounds
    And the player can fire again after the post-reload cooldown

  Scenario: Firing is blocked for 0.5 seconds after the reload finishes
    Given a reload has just completed
    When the player attempts to fire within 0.5 seconds
    Then no shot is fired
    And no muzzle flash is triggered
    When 0.5 seconds have elapsed since the reload finished
    Then the player can fire again

  Scenario: Weapon HUD shows remaining rounds
    Given the magazine has 4 rounds
    Then the HUD ammo counter shows "Ammo: 4/6"

  Scenario: Weapon HUD shows reloading indicator during reload
    Given a reload is in progress
    Then the HUD ammo counter indicates reloading
