# Talkers 广告变现方案

状态：调研完成，待实施
日期：2026-08-24

## 1. 前提与约束

Talkers 使用 Expo SDK 57 + React Native 0.86，仅支持新架构（旧架构在 RN 0.82 已移除）。这对广告 SDK 有一个硬约束：**所选 SDK 必须支持 bridgeless 新架构**，接入前需逐一确认。

所有广告 SDK 都包含原生代码，无法在 Expo Go 中运行，必须使用 development build（`expo run:ios` / `expo run:android`）或正式包测试。

配置通过 config plugin 注入原生工程，`expo prebuild` 时自动写入 `ios/` 和 `android/`，不需要手改原生目录。详见 [[build-and-release]]。

---

## 2. 海外：Google AdMob（首选）

### 2.1 安装

```bash
npx expo install react-native-google-mobile-ads expo-tracking-transparency
```

### 2.2 app.json 配置

AdMob 的 config plugin 键位于 `expo` 对象外层：

```json
{
  "expo": { "...": "..." },
  "react-native-google-mobile-ads": {
    "android_app_id": "ca-app-pub-xxxxxxxx~xxxxxxxx",
    "ios_app_id":     "ca-app-pub-xxxxxxxx~xxxxxxxx",
    "user_tracking_usage_description": "允许 Talkers 使用标识符为你展示更相关的广告。",
    "delay_app_measurement_init": true
  }
}
```

配置变更后执行 `npx expo prebuild --clean` 重新生成原生工程。SKAdNetwork 列表、`GADApplicationIdentifier` 等原生配置由插件自动写入，不需要手工操作。

### 2.3 初始化顺序

初始化必须按以下顺序执行，不能颠倒：

```ts
// src/ads/init.ts
import mobileAds, { AdsConsent } from 'react-native-google-mobile-ads';
import { requestTrackingPermissionsAsync } from 'expo-tracking-transparency';

export async function initAds() {
  await AdsConsent.gatherConsent();        // GDPR/UMP 同意表单
  await requestTrackingPermissionsAsync(); // iOS ATT 弹窗，必须在 initialize 之前
  await mobileAds().initialize();
}
```

`initAds()` 应在用户同意隐私协议之后、首次展示广告之前调用一次。**在用户同意之前不得调用**，否则国内外合规均有问题。

### 2.4 广告形式

**横幅（Banner）**

```tsx
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

<BannerAd
  unitId={__DEV__ ? TestIds.ADAPTIVE_BANNER : 'ca-app-pub-xxx/yyy'}
  size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
/>
```

**激励视频（Rewarded）** — 最适合口语练习场景

```tsx
import { useRewardedAd, TestIds } from 'react-native-google-mobile-ads';

const { isLoaded, isEarnedReward, load, show } = useRewardedAd(
  __DEV__ ? TestIds.REWARDED : 'ca-app-pub-xxx/yyy'
);

useEffect(() => { load(); }, [load]);
useEffect(() => {
  if (isEarnedReward) grantExtraTurns(5); // 奖励用户
}, [isEarnedReward]);
```

**插屏（Interstitial）** 用法与 `useRewardedAd` 对称，使用 `useInterstitialAd`。

> ⚠️ **开发期一律使用 `TestIds`**，用真实 unitId 自测会被 AdMob 判作刷量并封号。

---

## 3. 提升 eCPM：广告聚合

单接 AdMob 填充率和 eCPM 较低。量起来后可接聚合（mediation）平台：

| 平台 | RN SDK | 备注 |
|------|--------|------|
| AppLovin MAX | `react-native-applovin-max`（官方维护） | 新架构支持较好 |
| ironSource / LevelPlay | 官方 RN 插件 | 需确认新架构支持 |
| Unity Ads | 社区封装 | — |

聚合的模式是「一个 mediation SDK + 多个广告源适配器」，配置复杂度明显高于纯 AdMob。建议先用 AdMob 验证收入模型，量级合适后再迁聚合。

---

## 4. 国内渠道

AdMob 在国内安卓设备上基本无法填充（Google 服务不可用）。国内主流选择：

| 平台 | 覆盖 |
|------|------|
| 穿山甲 / GroMore（字节跳动） | 国内份额最大 |
| 优量汇（腾讯广告） | — |
| 快手磁力聚星 | — |
| 百青藤（百度） | — |

**国内 SDK 没有官方 RN 封装**，两条路：

1. 社区封装 — 质量参差，大多未适配新架构，接前需逐个验证。
2. 自写 Expo Module + config plugin — 只需暴露「加载/展示激励视频」「Banner 原生视图」等少数接口，工作量约 2～3 天，质量可控。

### 4.1 国内合规硬要求

不满足以下条件会被商店打回：

- 用户**同意隐私协议之前**禁止初始化 SDK，禁止采集设备标识。
- 隐私政策中必须列出接入的第三方 SDK 名称、采集字段、官方隐私政策链接。
- Android 使用 **OAID**（MSA 移动安全联盟 SDK）替代 IMEI，直接采集 IMEI 违反工信部要求。

---

## 5. Talkers 特有注意事项

### 5.1 广告与音频会话冲突

这是接入广告最容易踩的坑。激励视频和插屏播放时会**抢占系统音频焦点**：

- **iOS**：广告 SDK 会重置 `AVAudioSession` category，广告播完后不会自动恢复。
- **Android**：广告播放期间会触发 audio focus change 事件，打断正在进行的录音。

正确处理流程：

1. 展示广告前，停止 `expo-audio` 播放，结束 `expo-speech-recognition` 识别会话。
2. 广告关闭后，在回调中重新初始化音频会话，再恢复录音或播放。

**绝对不要**在录音或语音识别进行中弹出广告。

### 5.2 广告位置建议

口语练习需要专注，在练习过程中插入广告会显著拉低留存。推荐的广告组合：

- **激励视频**：用户主动触发，换取额外练习轮次或高级音色，不打扰主流程。
- **插屏**：仅在一轮完整对话结束后触发，加频控（如每 3 次会话最多 1 次，间隔 ≥ 5 分钟）。
- **Banner**：放在设置页、练习历史页等低专注度页面的底部，不出现在对话界面。

---

## 6. 最小可行接入路径

建议按以下顺序推进，每步可独立验证：

1. 接 AdMob，用测试 ID 在 development build 中跑通「激励视频换练习额度」完整闭环。
2. 解决音频会话冲突，确认广告关闭后录音和播放恢复正常。
3. 替换为真实 AdMob unitId，上 TestFlight / 内部测试轨道观察填充率和 eCPM。
4. 若需国内发行，单独评估穿山甲封装方案。
5. 量级合适后再考虑引入聚合平台。
