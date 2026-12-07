const { spawnSync } = require('node:child_process');

const build = spawnSync(
  process.execPath,
  [
    '--max-old-space-size=6144',
    require.resolve('react-scripts/bin/react-scripts.js'),
    'build',
    ...process.argv.slice(2),
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      DISABLE_ESLINT_PLUGIN: 'true',
      GENERATE_SOURCEMAP: process.env.GENERATE_SOURCEMAP ?? 'false',
    },
  }
);
if (build.error) throw build.error;
process.exitCode = build.status ?? 1;
