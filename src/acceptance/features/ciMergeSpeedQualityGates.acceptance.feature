Feature: CI quality gates speed up merge readiness without reducing quality
  In order to reduce pull request waiting time while keeping quality bars intact
  As a maintainer
  I want CI to skip expensive gates only when implementation source has not changed

  Scenario: Skip branch mutation gate when no implementation files changed
    Given a pull request with only non-implementation changes
    When quality gates run in CI
    Then the branch mutation gate reports a successful skip reason
    And mutation execution is not rerun

  Scenario: Reuse prior branch mutation pass metadata across pull request runs
    Given a pull request branch with a previously recorded passing mutation run
    When quality gates rerun for the same branch
    Then CI restores branch mutation pass metadata before running mutation gate

  Scenario: Skip coverage gate on pull requests with no implementation changes
    Given a pull request with only non-implementation changes
    When coverage gate runs in CI
    Then coverage execution is skipped with an explicit reason
    And required quality gates remain enforced for implementation-changing pull requests
