#!/usr/bin/env node
import { auditDockerignore, formatText, formatMarkdown } from '../src/index.js';

const HELP = `dockerignore-doctor

Audit .dockerignore files to keep Docker build contexts small and safer.

Usage:
  dockerignore-doctor [path] [options]
  dockignore [path] [options]

Options:
  --format <text|json|markdown> Output format (default: text)
  --fail-on <none|warn|error>   Exit non-zero for warnings/errors (default: none)
  --strict                      Treat recommended misses as errors
  -h, --help                    Show help

Examples:
  dockignore
  dockignore . --fail-on error
  dockignore . --format markdown > DOCKERIGNORE_AUDIT.md
`;

function parseArgs(argv) {
  const opts = { path: '.', format: 'text', failOn: 'none', strict: false };
  let pathSet = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      if (i >= argv.length) throw new Error(`${arg} requires a value`);
      return argv[i];
    };
    if (arg === '-h' || arg === '--help') return { help: true };
    if (arg === '--format') opts.format = next();
    else if (arg === '--fail-on') opts.failOn = next();
    else if (arg === '--strict') opts.strict = true;
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else if (!pathSet) { opts.path = arg; pathSet = true; }
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  if (!['text', 'json', 'markdown'].includes(opts.format)) throw new Error('--format must be text, json, or markdown');
  if (!['none', 'warn', 'error'].includes(opts.failOn)) throw new Error('--fail-on must be none, warn, or error');
  return opts;
}

try {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  const result = auditDockerignore(opts.path, opts);
  if (opts.format === 'json') console.log(JSON.stringify(result, null, 2));
  else if (opts.format === 'markdown') console.log(formatMarkdown(result));
  else console.log(formatText(result));

  if (opts.failOn === 'error' && result.summary.errors > 0) process.exit(1);
  if (opts.failOn === 'warn' && (result.summary.errors > 0 || result.summary.warnings > 0)) process.exit(1);
} catch (error) {
  console.error(`dockerignore-doctor: ${error.message}`);
  process.exit(2);
}
