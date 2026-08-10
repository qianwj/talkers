# Repository Guidelines

## Project Structure & Module Organization

Talkers is a local-first Expo 57 React Native app written in strict TypeScript. Expo Router screens live in `src/app/`; feature UI and domain logic belong under `src/features/`. Shared device adapters go in `src/lib/`, local persistence and migrations in `src/storage/`, AI provider interfaces in `src/ai/`, visual tokens in `src/theme/`, and shared domain types in `src/types/`. Put static media in `assets/` and architecture decisions or runbooks in `docs/`.

## Build, Test, and Development Commands

Install dependencies with `npm install`; no backend or environment file is required.

- `npm run start` starts the Expo development server.
- `npm run ios`, `npm run android`, and `npm run web` launch the corresponding targets.
- `npm run lint` runs the Expo ESLint configuration.
- `npm run typecheck` checks strict TypeScript without emitting files.
- `npm run check` runs lint and type checking together.
- `npx expo export --platform web` verifies a production web export.

There is no automated test suite yet. Add focused repository and migration tests with local persistence work. Verify recording, permissions, file cleanup, and SecureStore behavior on physical iOS and Android devices.

## Coding Style & Naming Conventions

Use two-space indentation, semicolons, single quotes where the formatter permits, and explicit TypeScript domain types. Follow the existing Expo ESLint configuration and run `npm run check` before submission. Use `PascalCase` for React components, `camelCase` for functions and variables, and kebab-case filenames such as `scenario-row.tsx`. Prefer the `@/` alias for imports from `src/`. Keep feature logic close to its feature and expose storage or AI behavior through interfaces rather than importing implementation details into screens.

## Local Data & Security

Practice data and recordings remain on the device by default. Store structured data in SQLite, recordings in the app document directory, disposable media in the cache directory, and API keys only in SecureStore. Never log prompts, transcripts, recordings, provider responses, or credentials. Database records should store relative file paths. Any remote AI request requires explicit user configuration and consent.

## Commit & Pull Request Guidelines

Git history is not present in this checkout, so use short imperative commit subjects, such as `Add local conversation repository`, and keep commits focused. Pull requests should explain behavior changes, list verification commands, link related issues, and include screenshots or recordings for UI changes. Call out schema migrations, native permissions, file-format changes, and privacy implications explicitly.
