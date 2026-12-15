#!/usr/bin/env node
/**
 * Upload a planned dist tree. Content files first, then entry files
 * (manifest before the build stamp) via a temporary name and rename.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { planUpload, tempNameFor } from './ionosDeploy.mjs';

const distDir = process.env.DIST_DIR;
const remote = process.env.REMOTE || '/';
const host = process.env.SFTP_HOST;
const user = process.env.SFTP_USER;
const port = process.env.PORT || '22';
const knownHosts = process.env.KNOWN_HOSTS;

function listLocal(dir, rel = '') {
  const rows = [];
  for (const name of readdirSync(path.join(dir, rel))) {
    const next = rel ? `${rel}/${name}` : name;
    const full = path.join(dir, next);
    const st = statSync(full);
    if (st.isDirectory()) rows.push(...listLocal(dir, next));
    else {
      const bytes = readFileSync(full);
      rows.push({
        path: next.replace(/\\/g, '/'),
        bytes: st.size,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
    }
  }
  return rows;
}

function runSftp(commands) {
  return new Promise((resolve, reject) => {
    const args = [
      '-o', 'BatchMode=no',
      '-o', 'StrictHostKeyChecking=yes',
      '-o', `UserKnownHostsFile=${knownHosts}`,
      '-P', String(port),
      '-b', '-',
      `${user}@${host}`,
    ];
    const key = String(process.env.SFTP_KEY || '');
    let keyFile = '';
    if (key) {
      keyFile = path.join(mkdtempSync(path.join(tmpdir(), 'pof-sftp-')), 'key');
      writeFileSync(keyFile, key.endsWith('\n') ? key : `${key}\n`, { mode: 0o600 });
      args.splice(args.length - 1, 0, '-i', keyFile);
    }
    const pass = String(process.env.SFTP_PASS || '');
    const command = pass ? 'sshpass' : 'sftp';
    const commandArgs = pass ? ['-e', 'sftp', ...args] : args;
    const child = spawn(command, commandArgs, {
      env: { ...process.env, SSHPASS: pass },
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    child.stdin.write(`${commands.filter(Boolean).join('\n')}\n`);
    child.stdin.end();
    child.on('error', reject);
    child.on('close', (code) => {
      if (keyFile) rmSync(path.dirname(keyFile), { recursive: true, force: true });
      if (code === 0) resolve();
      else reject(new Error(`sftp exited ${code}`));
    });
  });
}

async function readRemoteManifest() {
  const dest = path.join(mkdtempSync(path.join(tmpdir(), 'pof-remote-')), 'web-offline-manifest.json');
  try {
    await runSftp([`cd ${remote}`, `get web-offline-manifest.json ${dest}`]);
    return JSON.parse(readFileSync(dest, 'utf8'));
  } catch {
    return null;
  }
}

function groupsByTop(items, limit = 4) {
  const grouped = new Map();
  for (const item of items) {
    const top = item.path.split('/')[0];
    if (!grouped.has(top)) grouped.set(top, []);
    grouped.get(top).push(item);
  }
  const groups = [...grouped.values()];
  if (groups.length <= limit) return groups;
  const buckets = Array.from({ length: limit }, () => []);
  groups.forEach((group, index) => buckets[index % limit].push(...group));
  return buckets.filter((bucket) => bucket.length);
}

async function main() {
  if (!distDir || !host || !user || !knownHosts) {
    throw new Error('DIST_DIR, SFTP_HOST, SFTP_USER and KNOWN_HOSTS are required');
  }
  const localFiles = listLocal(distDir);
  const remoteManifest = await readRemoteManifest();
  const plan = planUpload({ localFiles, remoteManifest });
  const stage = mkdtempSync(path.join(tmpdir(), 'pof-ionos-'));
  for (const file of plan.content) {
    const from = path.join(distDir, file.path);
    const to = path.join(stage, file.path);
    mkdirSync(path.dirname(to), { recursive: true });
    cpSync(from, to);
  }
  if (plan.content.length) {
    const groups = groupsByTop(plan.content, 4);
    await Promise.all(groups.map(async (group) => {
      const groupStage = mkdtempSync(path.join(tmpdir(), 'pof-ionos-group-'));
      for (const file of group) {
        const to = path.join(groupStage, file.path);
        mkdirSync(path.dirname(to), { recursive: true });
        cpSync(path.join(distDir, file.path), to);
      }
      await runSftp([`lcd ${groupStage}`, `cd ${remote}`, 'put -r .']);
      rmSync(groupStage, { recursive: true, force: true });
    }));
  }
  if (plan.retired.length) {
    await runSftp([`cd ${remote}`, ...plan.retired.map((name) => `rm ${name}`)]);
  }
  for (const file of plan.entries) {
    const temp = tempNameFor(file.path);
    await runSftp([
      `lcd ${path.dirname(path.join(distDir, file.path))}`,
      `cd ${remote}`,
      `put ${path.basename(file.path)} ${temp}`,
      `rename ${temp} ${file.path}`,
    ]);
  }
  rmSync(stage, { recursive: true, force: true });
  console.log(JSON.stringify({
    full: plan.full,
    content: plan.content.length,
    entries: plan.entries.map((file) => file.path),
    retired: plan.retired.length,
  }));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
