Feature: Manual QA launch policy is conditional on game/runtime changes
  In order to avoid unnecessary manual runtime launches
  As a maintainer
  I want workflow policy to require opening the game only for game/runtime behavior changes

  Scenario: Require in-game manual QA launch for game/runtime behavior changes
    Given hardener has passed for a feature change
    And the change set includes game/runtime behavior changes
    When workflow evaluates manual QA handoff requirements
    Then workflow requires opening the game for manual QA verification

  Scenario: Skip in-game launch for non-game-only changes
    Given hardener has passed for a feature change
    And the change set includes only non-game changes
    When workflow evaluates manual QA handoff requirements
    Then workflow skips opening the game
    And workflow reports an explicit skip reason