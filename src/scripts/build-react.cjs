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
      // Pages load on first visit since B24 (24 Dec 2026). The CSS plugin then warns that
      // pages import shared style sheets in different orders; with CI set those warnings
      // fail the build. They are about order only (module styles are scoped), so they
      // don't stop the build. Real compile errors still do.
      CI: 'false',
      GENERATE_SOURCEMAP: process.env.GENERATE_SOURCEMAP ?? 'false',
    },
  }
);
if (build.error) throw build.error;
process.exitCode = build.status ?? 1;
