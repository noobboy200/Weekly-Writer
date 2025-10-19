import { execSync } from 'child_process';

function run(cmd) {
  console.log('> ' + cmd);
  execSync(cmd, { stdio: 'inherit' });
}

try {
  run('node scripts/generate_report.mjs');
  run('node scripts/push_to_notion.mjs');
} catch (e) {
  console.error('Pipeline failed:', e?.message || e);
  process.exit(1);
}
