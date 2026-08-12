const { spawnSync } = require('child_process');
const path = require('path');

const nextCli = path.join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next');
const result = spawnSync(process.execPath, [nextCli, 'build'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    // TypeScript is validated separately in CI. Avoid running the same
    // memory-heavy check again during a constrained cPanel build.
    SKIP_NEXT_TYPECHECK: '1',
  },
});

process.exit(result.status ?? 1);
