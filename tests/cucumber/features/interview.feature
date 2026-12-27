# language: en
Feature: Interview mode
  As a developer training for an interview
  I want the app to read questions aloud with a pause between them
  So that I can answer out loud without touching the screen

  Background:
    Given I am signed in as "tester@example.com"

  Scenario: Opening the interview panel
    When I open the app
    And I open the interview mode
    Then I see the text "Режим интервью"
    And I see the text "Вопрос 1 из 4"

  Scenario: Adjusting the pause between questions
    When I open the app
    And I open the interview mode
    And I set the pause to "5" seconds
    Then I see the text "5 сек"

  Scenario: Running the interview
    When I open the app
    And I open the interview mode
    And I start the interview
    Then I see the text "Пауза — отвечай вслух"

  Scenario: Marking a question during the interview
    When I open the app
    And I open the interview mode
    And I mark the current interview question as done
    Then I see the text "Снять отметку"
