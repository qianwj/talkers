# Talkers 本地优先架构设计

状态：已确认，待实现  
日期：2026-08-09

## 1. 目标

Talkers 默认在用户设备上保存场景配置、对话、评分、录音和设置，不要求注册账号，也不依赖 Talkers 自建服务器。应用应在断网时仍能浏览历史记录、管理数据，并使用不依赖网络的能力。

本设计的核心原则是：

- 能在本地完成的存储和计算不发送到云端。
- 用户数据默认不上传；备份、同步和远程 AI 均需用户明确选择。
- Talkers 不在客户端内置开发者共享的 AI 密钥。
- 数据访问通过仓储接口隔离，避免 UI 直接依赖 SQLite、文件系统或 AI 供应商。

首期正式支持 iOS 和 Android。Web 仅用于界面预览，不承诺与原生端相同的持久化和密钥安全能力。

## 2. 非目标

首期不提供 Talkers 账号、跨设备自动同步、团队共享、云端历史记录、服务端推送或运营后台。端侧 LLM/STT 不作为首期上线的阻塞项，但架构应允许后续加入。

## 3. 系统边界

```text
Expo App
  |-- SQLite: 对话、消息、评分、设置索引
  |-- DocumentDirectory: 用户录音和导出文件
  |-- CacheDirectory: 可随时重建的 TTS 临时文件
  |-- SecureStore: 用户提供的 AI API Key
  |-- System TTS: iOS / Android 系统语音
  `-- AI Provider
       |-- BYOK 远程供应商（用户主动开启）
       `-- 端侧模型（后续）
```

目标运行架构不包含远程后端、账号系统或服务端数据存储。应用安装后即可离线启动，核心功能不能依赖任何环境变量或外部服务。

## 4. 本地数据设计

使用 `expo-sqlite`，所有写操作通过事务完成。使用 UUID 作为主键，时间统一保存为 UTC ISO 8601 字符串。通过 `PRAGMA user_version` 管理顺序迁移；应用启动时必须先完成迁移，再渲染依赖数据的页面。

建议的核心表：

```text
conversations
  id, scenario_slug, title, config_json,
  last_message_at, created_at, updated_at

messages
  id, conversation_id, client_message_id,
  role, status, content, grammar_json, score_json,
  audio_path, created_at, updated_at

practice_results
  id, conversation_id, summary_json, created_at

settings
  key, value_json, updated_at
```

约束要求：

- 删除 `conversation` 时级联删除消息和练习结果，并在事务完成后清理关联音频。
- `client_message_id` 唯一，用于防止重试产生重复消息。
- JSON 字段在仓储边界使用 Zod 校验，解析失败不能导致整个历史页面崩溃。
- 内置场景继续随应用打包，不复制到数据库；数据库只保存 `scenario_slug` 和用户配置。

目标代码边界：

```text
src/storage/              数据库初始化、迁移、文件管理
src/features/*/data/      Feature 仓储及查询
src/ai/                   AI 接口、供应商适配器、提示词组装
src/types/                持久化和领域类型
```

## 5. 文件与容量管理

录音保存在应用文档目录，数据库只记录相对路径：

```text
talkers/recordings/<conversation-id>/<message-id>.m4a
talkers/exports/<timestamp>.talkers-backup
```

TTS 结果放入缓存目录，可由系统或应用随时删除。文件先写入临时名称，完成后再原子移动，避免中断留下半成品。设置页展示 Talkers 占用空间，并提供删除录音缓存、删除单次对话和清空全部数据的操作。清理失败应记录不含内容的诊断信息，并可在下次启动重试。

## 6. AI 与语音策略

定义统一接口，业务层不直接调用具体供应商：

```ts
interface ConversationProvider {
  complete(request: ConversationRequest): Promise<ConversationResponse>;
}

interface TranscriptionProvider {
  transcribe(localAudioUri: string): Promise<Transcript>;
}

interface SpeechProvider {
  speak(text: string, options: SpeechOptions): Promise<void>;
}
```

首期采用以下顺序：

1. TTS 使用系统语音，不上传文本到 Talkers 服务。
2. LLM/STT 支持用户自带 API Key；Key 仅存入 `SecureStore`，绝不写入 SQLite、日志或导出文件。
3. 发起远程请求前明确提示数据将发送给所选供应商，并展示供应商隐私政策入口。
4. 后续增加端侧 LLM/STT 适配器，保持仓储和 UI 不变。

应用必须支持取消、超时和失败重试。AI 响应应先以 `pending` 消息落库，成功后更新为 `complete`，失败则标记 `failed`，从而保证进程被系统终止后仍可恢复一致状态。

## 7. 安全与隐私

- 默认关闭分析、崩溃正文采集和网络日志；诊断信息不得包含提示词、转写、录音、密钥或完整供应商响应。
- SQLite 和录音依赖操作系统应用沙箱及设备锁保护；首期不宣称数据库内容已端到端加密。
- 若未来需要更高保护等级，使用 SQLCipher 或等价方案，并将数据库密钥保存在 `SecureStore`。
- 清空数据必须删除数据库、录音、缓存和 SecureStore 密钥，并在界面二次确认。
- 本地备份默认不包含 API Key。备份格式必须带 `formatVersion`、校验值，并在导出前加密。

## 8. 备份与恢复

卸载应用可能导致数据永久丢失，因此首个公开版本应支持手动导出和导入。备份由版本化 JSON 清单、SQLite 数据快照和可选录音组成，经用户设置的口令加密后交给系统分享面板。导入先在临时目录完成格式校验、解密和数据校验，通过后再以事务合并或替换；任何失败均不得破坏现有数据。

iCloud、Google Drive 或其他同步只能作为后续显式开启的用户自管目标，不能成为启动或使用应用的前置条件。

## 9. 实施阶段

1. 引入 `expo-sqlite`、文件系统和系统 TTS 能力，建立迁移器与仓储测试。
2. 将场景、对话和消息页面切换到本地仓储，完成离线创建、恢复和删除流程。
3. 加入系统 TTS、录音管理、容量统计和生命周期清理。
4. 实现 BYOK 设置与 AI 适配器，完成敏感日志审计。
5. 实现加密备份、恢复和全量删除。
6. 清理废弃的远程后端路径，并同步更新 README 与架构说明。
7. 评估端侧 STT/LLM 的机型覆盖、模型大小、耗电和许可证后再决定集成。

## 10. 验收标准

- 无网络、无账号、无任何后端配置时可启动并完成本地对话管理。
- 强制关闭并重启应用后，对话状态和已完成录音保持一致。
- 未配置 BYOK 时不会发生任何 AI 网络请求。
- 删除对话或清空数据后，数据库记录和关联文件均不可再访问。
- API Key 不出现在数据库、备份、日志或错误报告中。
- 数据迁移、损坏 JSON、存储不足和 AI 请求中断均有可恢复行为。
- iOS 与 Android 真机验证录音权限、后台中断、文件清理和系统 TTS。

## 11. 待决事项

- 首批支持的远程 AI 供应商及其数据保留选项。
- 备份加密算法、口令派生参数和最大归档尺寸。
- 端侧模型的最低设备要求及模型下载渠道。
- 是否允许用户选择“仅保存文字，不保留录音”的默认策略。
