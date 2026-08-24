# Talkers 构建与发布方案

状态：已确认，待实施
日期：2026-08-24

## 1. 目标

Talkers 使用 Expo SDK 开发，但构建、签名和上架流程不依赖 EAS（Expo Application Services）付费云服务。所有发布环节都应能在本地机器或自托管 CI 上完成。

本方案同时说明 React Native 应用的上架合规注意事项。

## 2. Expo SDK 与 EAS 的区别

这是选型上最容易混淆的一点：

- **Expo SDK**：开源免费。`expo-audio`、`expo-router`、`expo-secure-store` 等库以及 `expo prebuild`、`expo run:*` 命令都属于这一部分，可无限制使用。
- **EAS**：付费云服务，包含 EAS Build（云构建）、EAS Submit（云上传）、EAS Update（OTA 热更新）。这三项都有免费的本地替代方案。

继续使用 Expo SDK 不会绑定 EAS。

## 3. 上架合规

React Native 打包产出的是标准 iOS/Android 原生包，审核流程与原生应用完全一致，本身不构成上架障碍。唯一需要注意的是热更新：

- **App Store**：Guideline 2.5.2 禁止审核通过后通过下载代码改变应用核心功能。仅推送 JS bundle 修复缺陷通常可以接受，但用热更新绕过审核发布新功能存在被拒或下架的风险。
- **Google Play**：对 OTA 更新基本无限制。
- **国内 Android 渠道**（华为、小米等）：部分渠道明确限制热更新，要求关闭或报备，部分渠道会人工审查动态执行的 JS 逻辑。

Talkers 当前依赖中不含 `expo-updates`，即没有启用热更新，因此不受上述条款影响。若后续引入热更新，应遵循：热更新仅用于缺陷修复，功能变更一律走正常审核；国内渠道包考虑直接关闭该能力。

## 4. 原生工程生成

项目采用 CNG（Continuous Native Generation）模式，`/ios` 和 `/android` 已在 `.gitignore` 中忽略，由命令按需生成：

```bash
npx expo prebuild            # 生成 ios/ 和 android/
npx expo prebuild --clean    # 配置变更后重新生成
```

原生配置的唯一事实来源是 `app.json` 与 config plugin。**不要直接修改生成目录中的文件**，改动会在下次 prebuild 时丢失；需要修改原生工程时应使用 config plugin。

CI 环境在构建前执行一次 `npx expo prebuild` 即可，无需将原生目录提交进仓库。

## 5. 本地构建

### Android

```bash
cd android
./gradlew bundleRelease      # 产出 AAB，Google Play 要求的格式
./gradlew assembleRelease    # 产出 APK，用于国内渠道和内部分发
```

产物位于 `android/app/build/outputs/`。

### iOS

```bash
xcodebuild -workspace ios/Talkers.xcworkspace \
  -scheme Talkers \
  -configuration Release \
  -archivePath build/Talkers.xcarchive \
  archive

xcodebuild -exportArchive \
  -archivePath build/Talkers.xcarchive \
  -exportOptionsPlist ios/ExportOptions.plist \
  -exportPath build/ipa
```

也可以通过 Xcode Organizer 完成归档和导出。

## 6. 签名与上传

使用 Fastlane 替代 EAS Submit，完全免费：

```bash
gem install fastlane
```

对应关系：

| 环节 | 工具 |
|------|------|
| iOS 证书与描述文件管理 | `fastlane match` |
| iOS 构建 | `fastlane gym` |
| 上传 App Store / TestFlight | `fastlane deliver` / `fastlane pilot` |
| 上传 Google Play | `fastlane supply` |

签名材料（`*.p8`、`*.p12`、`*.mobileprovision`、`*.jks`）已在 `.gitignore` 中排除，不得提交进仓库；CI 中通过密钥管理服务或加密变量注入。

## 7. CI

GitHub Actions 的典型流程：

1. `npm ci`
2. `npm run check`（lint + typecheck）
3. `npx expo prebuild`
4. 平台构建（Gradle / xcodebuild）
5. Fastlane 上传

iOS 构建需要 macOS runner。GitHub 托管的 macOS runner 有免费额度限制，如构建频次高，可改用自托管 runner。

## 8. 方案对照

| 功能 | EAS 付费方案 | 本项目采用 |
|------|-------------|-----------|
| 构建 | EAS Build | `expo prebuild` + 本地 Gradle / xcodebuild |
| 上传 | EAS Submit | Fastlane |
| 热更新 | EAS Update | 暂不使用；如需再评估自建服务端 |
| CI | EAS 托管 | GitHub Actions（iOS 用自托管 runner） |

## 9. 上架前待办

- `app.json` 中 iOS `bundleIdentifier` 和 Android `package` 目前均为 `com.anonymous.talkers`，这是 prebuild 的默认占位值，发布前必须改为正式的应用标识。
- 建立 App Store Connect 与 Google Play Console 应用条目。
- 配置 Fastlane（`ios/fastlane/` 与 `android/fastlane/` 尚未创建）。
- 准备 iOS `ExportOptions.plist` 与 Android 签名密钥库。
