import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const REQUIRED = [
  { group: 'git metadata', patterns: ['.git', '.git/'] },
  { group: 'env files', patterns: ['.env', '.env*', '*.env'] },
  { group: 'node_modules', patterns: ['node_modules', 'node_modules/'] },
];

const RECOMMENDED = [
  { group: 'logs', patterns: ['*.log', 'logs', 'logs/'] },
  { group: 'coverage', patterns: ['coverage', 'coverage/'] },
  { group: 'build output', patterns: ['dist', 'dist/', 'build', 'build/'] },
  { group: 'cache dirs', patterns: ['.cache', '.cache/', '.next', '.next/', '.nuxt', '.nuxt/'] },
  { group: 'editor files', patterns: ['.DS_Store', '.vscode', '.idea'] },
  { group: 'dependency caches', patterns: ['.npm', '.npm/', '.yarn/cache', '.pnpm-store'] },
];

export function auditDockerignore(input = '.', options = {}) {
  const root = resolve(input);
  const dir = existsSync(root) && statSync(root).isFile() ? dirname(root) : root;
  const dockerfile = findDockerfile(dir);
  const dockerignorePath = resolveDockerignore(root);
  const findings = [];

  if (!dockerfile) findings.push(finding('missing_dockerfile', 'info', 'No Dockerfile found. Audit still checks .dockerignore if present.'));
  if (!existsSync(dockerignorePath)) {
    findings.push(finding('missing_dockerignore', 'error', '.dockerignore is missing. Docker may send secrets or huge folders into the build context.'));
    return { root: dir, dockerignorePath, dockerfile, entries: [], suggestions: suggestedDockerignore(), summary: summarize(findings), findings };
  }

  const content = readFileSync(dockerignorePath, 'utf8');
  const entries = parseDockerignore(content);
  for (const rule of REQUIRED) {
    if (!hasAny(entries, rule.patterns)) findings.push(finding(`missing_${slug(rule.group)}`, 'error', `Missing ignore for ${rule.group}: add one of ${rule.patterns.join(', ')}.`));
  }
  for (const rule of RECOMMENDED) {
    if (!hasAny(entries, rule.patterns)) findings.push(finding(`missing_${slug(rule.group)}`, options.strict ? 'error' : 'warning', `Consider ignoring ${rule.group}: ${rule.patterns.join(', ')}.`));
  }

  if (entries.some((x) => x.negated && /\.env/.test(x.value))) findings.push(finding('env_unignored', 'error', 'A negation rule appears to re-include env files. Avoid shipping secrets in build context.'));
  if (content.includes('\r\n')) findings.push(finding('crlf_line_endings', 'info', 'File uses CRLF line endings. This is usually fine, but LF is more common in Docker examples.'));

  return { root: dir, dockerignorePath, dockerfile, entries, suggestions: suggestedDockerignore(), summary: summarize(findings), findings };
}

function resolveDockerignore(input) {
  const p = resolve(input);
  if (existsSync(p) && statSync(p).isFile()) return p;
  return join(p, '.dockerignore');
}

function findDockerfile(dir) {
  const names = ['Dockerfile', 'dockerfile'];
  for (const name of names) {
    const p = join(dir, name);
    if (existsSync(p)) return p;
  }
  return null;
}

export function parseDockerignore(content) {
  return content.split(/\r?\n/).map((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return null;
    const negated = line.startsWith('!');
    const value = negated ? line.slice(1) : line;
    return { value: normalize(value), negated, line: index + 1 };
  }).filter(Boolean);
}

function normalize(value) {
  return value.replace(/^\/+/, '').replace(/\/+$/, (m) => m.length ? '/' : '');
}

function hasAny(entries, patterns) {
  const values = new Set(entries.filter((e) => !e.negated).map((e) => e.value));
  return patterns.some((pattern) => values.has(normalize(pattern)) || values.has(pattern));
}

function suggestedDockerignore() {
  return ['.git', '.env', '.env*', 'node_modules', '*.log', 'coverage', 'dist', 'build', '.cache', '.DS_Store'];
}

function finding(rule, severity, message) {
  return { rule, severity, message };
}

function summarize(findings) {
  return {
    total: findings.length,
    errors: findings.filter((f) => f.severity === 'error').length,
    warnings: findings.filter((f) => f.severity === 'warning').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export function formatText(result) {
  const lines = [`Dockerignore Doctor: ${result.summary.errors} errors, ${result.summary.warnings} warnings, ${result.summary.info} info`];
  if (!result.findings.length) return `${lines[0]}\n✓ .dockerignore looks healthy.`;
  for (const item of result.findings) lines.push(`${icon(item.severity)} ${item.severity.padEnd(7)} ${item.rule} — ${item.message}`);
  lines.push('', 'Suggested baseline:', ...result.suggestions.map((x) => `  ${x}`));
  return lines.join('\n');
}

export function formatMarkdown(result) {
  const lines = ['# Dockerignore Doctor Report', '', `**${result.summary.errors}** errors · **${result.summary.warnings}** warnings · **${result.summary.info}** info`, ''];
  if (result.findings.length) {
    lines.push('| Severity | Rule | Message |', '|---|---|---|');
    for (const item of result.findings) lines.push(`| ${item.severity} | ${item.rule} | ${escapePipes(item.message)} |`);
  } else {
    lines.push('.dockerignore looks healthy.');
  }
  lines.push('', '## Suggested baseline', '', '```dockerignore', ...result.suggestions, '```');
  return `${lines.join('\n')}\n`;
}

function icon(severity) {
  return severity === 'error' ? '!' : severity === 'warning' ? '~' : '-';
}

function escapePipes(value) {
  return String(value).replace(/\|/g, '\\|');
}
