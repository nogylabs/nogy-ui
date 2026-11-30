module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  plugins: ['import', 'boundaries'],
  settings: {
    'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js', '.jsx'] } },
    'boundaries/elements': [
      { type: 'app', pattern: 'src/app/*' },
      { type: 'domains', pattern: 'src/domains/*', capture: ['domain'] },
      { type: 'shared', pattern: 'src/shared/*' },
    ],
    'boundaries/ignore': ['src/App.tsx', 'src/main.tsx'],
  },
  rules: {
    'import/no-cycle': 'error',

    'boundaries/element-types': [
      'error',
      {
        default: 'disallow',
        rules: [
          { from: 'app', allow: ['domains', 'shared'] },
          { from: 'domains', allow: ['shared'] },
          { from: 'shared', allow: ['shared'] },
        ],
      },
    ],

    'boundaries/no-private': 'off',
  },
  overrides: [
    {
      files: [
        'src/domains/boards/kanban/pages/KanbanBoard.tsx',
        'src/domains/activities/pages/Browse.tsx',
        'src/domains/activities/components/ActivityDetailModal.tsx',
        'src/shared/components/Layout/Layout.tsx',
        'src/shared/components/Layout/Topbar.tsx',
        'src/domains/identity/pages/MyTimePage.tsx',
        'src/domains/identity/components/my-time/**/*.tsx',
        'src/domains/workspaces/components/ContextualScreenEditModal.tsx',
        'src/domains/workspaces/components/ContextualFieldSchemeEditModal.tsx',
      ],
      rules: {
        'boundaries/element-types': 'off',
      },
    },
  ],
};
