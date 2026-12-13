const globals = require("globals");
const pluginPrettier = require("eslint-plugin-prettier");

module.exports = [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "coverage/**",
      "**/*.config.js",
      "**/*.test.js",
      "**/*.spec.js",
      "src/e2e/**"
    ],
  },
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      prettier: pluginPrettier,
    },
    rules: {
      "prettier/prettier": "error",
      "no-unused-vars": ["warn", { 
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^_",
        ignoreRestSiblings: true
      }],
      "no-console": ["warn", { 
        allow: ["warn", "error"] 
      }],
      "prefer-const": "warn",
      "no-var": "off",
      "eqeqeq": ["error", "always"],
      "curly": ["error", "all"],
    },
  },
];