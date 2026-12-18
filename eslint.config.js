import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', '.html/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
