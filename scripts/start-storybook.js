// scripts/start-storybook.js
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function loadEnvFile(filePath, shellKeys) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;

    const key = line.slice(0, eqIndex).replace(/^export\s+/, '').trim();
    if (!key || shellKeys.has(key)) continue;

    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function getFlagValue(argv, names) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    for (const name of names) {
      if (arg === name && argv[i + 1]) return argv[i + 1];
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return '';
}

const shellKeys = new Set(Object.keys(process.env));
loadEnvFile(path.resolve('.env'), shellKeys);
loadEnvFile(path.resolve('.env.local'), shellKeys);

const rawExtraArgs = process.argv.slice(2);
const extraArgs = rawExtraArgs.filter((arg) => arg !== '--no-open');
const args = ['dev'];

const hasFlag = (names) =>
  extraArgs.some((arg) => names.some((n) => arg === n || arg.startsWith(`${n}=`)));

const port = getFlagValue(extraArgs, ['-p', '--port']) || process.env.SB_DEV_PORT || '6006';
if (!hasFlag(['-p', '--port'])) {
  args.push('-p', port);
}

const host = getFlagValue(extraArgs, ['-h', '--host']) || process.env.SB_DEV_HOST?.trim() || '';
if (host && !hasFlag(['-h', '--host'])) {
  args.push('-h', host);
}

args.push(...extraArgs);

const bin = process.platform === 'win32' ? 'storybook.cmd' : 'storybook';
const child = spawn(bin, args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    CI: 'true',
    BROWSER: 'none',
  },
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
