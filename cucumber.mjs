// Конфигурация Cucumber: где лежат Gherkin-сценарии и их шаги (на TypeScript).
// Запуск через `npm run test:bdd` (node --import tsx ...), поэтому requireModule не нужен.
// Для .mjs профиль по умолчанию задаётся прямо в `export default` (без вложенного ключа `default`).
export default {
  paths: ['tests/cucumber/features/**/*.feature'],
  import: ['tests/cucumber/steps/**/*.ts'],
  format: ['progress-bar', 'summary'],
  parallel: 1,
};
