// Конфигурация Cucumber: где лежат Gherkin-сценарии и их шаги (на TypeScript).
export default {
  default: {
    paths: ['tests/cucumber/features/**/*.feature'],
    import: ['tests/cucumber/steps/**/*.ts'],
    requireModule: ['tsx'],
    format: ['progress-bar', 'summary'],
    parallel: 1,
    publishQuiet: true,
  },
};
