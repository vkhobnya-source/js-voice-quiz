# language: en
Feature: Browsing interview questions
  As a developer preparing for an interview
  I want to browse, filter and mark questions
  So that I can track what I have already learned

  Background:
    Given I am signed in as "tester@example.com"

  Scenario: All questions are listed
    When I open the app
    Then I see "4" question cards

  Scenario: Filtering by track
    When I open the app
    And I filter by track "Playwright"
    Then I see "1" question cards

  Scenario: Filtering by level
    When I open the app
    And I filter by level "junior"
    Then I see "2" question cards

  Scenario: Revealing an answer
    When I open the app
    And I reveal the answer of the first question
    Then I see the answer "Функция, помнящая свою область видимости."

  Scenario: Switching the language
    When I open the app
    And I switch the language to "Eng"
    Then I see the text "What is a closure?"

  Scenario: Marking a question as done
    When I open the app
    And I mark the first question as done
    Then the progress shows "1 из 4 пройдено"
