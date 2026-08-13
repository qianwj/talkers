# Talkers

Talkers is a local-first AI speaking coach for iOS and Android, built with Expo, React Native, and strict TypeScript. Practice history and recordings are designed to remain on the user's device.

## Stack

| Layer | Technology |
| --- | --- |
| App | Expo 57, React Native 0.86, Expo Router |
| Local data | SQLite and the device file system (planned) |
| Secrets | Expo SecureStore |
| Audio | Expo Audio and system text-to-speech |
| Validation | Zod |

The accepted architecture is documented in [`docs/local-first-design.md`](docs/local-first-design.md).

## Requirements

- Node.js 24+
- npm 11+
- Xcode for the iOS simulator, or Android Studio for the Android emulator

## App Setup

```bash
npm install
npm run ios
```

Use `npm run android` for Android or `npm run web` for the browser preview. No account, environment file, Docker service, or remote backend is required.

The app supports direct, user-configured model requests for OpenAI, Anthropic, Gemini, Ollama, and OpenAI-compatible endpoints. Conversation history is stored locally per scenario: in the app document directory on native platforms and in browser local storage for Web preview.

## Privacy Boundary

Talkers does not require login and does not upload practice history by default. Future remote AI integrations must be explicitly enabled by the user and use a user-provided API key stored in SecureStore. API keys must never be committed, logged, written to SQLite, or included in backups.

## Verification

```bash
npm run check
npx expo export --platform web
```

Native interaction and permission flows must also be verified on iOS and Android devices; the web export does not validate microphone behavior or secure storage.
