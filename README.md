# dockerignore-doctor

[![CI](https://github.com/funnyhcat-dotcom/dockerignore-doctor/actions/workflows/ci.yml/badge.svg)](https://github.com/funnyhcat-dotcom/dockerignore-doctor/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Audit `.dockerignore` files to keep Docker build contexts small and safer.

## Why

A weak or missing `.dockerignore` can make Docker builds slow and accidentally send sensitive files into the build context.

This tiny CLI checks for common misses:

- `.git`
- `.env` / `.env*`
- `node_modules`
- logs
- coverage
- `dist` / `build`
- cache directories
- editor files

## Try it

```bash
npx dockerignore-doctor
```

Alias after install:

```bash
dockignore .
```

## Usage

```bash
# scan current project
npx dockerignore-doctor

# fail CI if required ignores are missing
npx dockerignore-doctor --fail-on error

# stricter recommended checks
npx dockerignore-doctor --strict --fail-on warn

# markdown report
npx dockerignore-doctor --format markdown > DOCKERIGNORE_AUDIT.md
```

## Suggested baseline

```dockerignore
.git
.env
.env*
node_modules
*.log
coverage
dist
build
.cache
.npm
.pnpm-store
.DS_Store
```

## CI

```yaml
- run: npx dockerignore-doctor --fail-on error
```

## License

MIT
