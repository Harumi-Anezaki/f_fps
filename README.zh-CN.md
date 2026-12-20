# f_fps

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

一款基于 TypeScript、Vite 与 Three.js 构建的浏览器 3D 第一人称射击（FPS）游戏。

## 主要功能

- **WebGL 3D 渲染（计划中）**：使用 Three.js 在浏览器中渲染轻量化 3D 场景。
- **第一人称操作（计划中）**：通过 Pointer Lock API 支持鼠标视角转动与 WASD 键盘移动。
- **音效播放（计划中）**：使用 Web Audio API 播放射击与命中等音效。
- **战术 HUD（计划中）**：提供不干扰游戏操作的轻量化 DOM 叠加层 HUD。

## 运行环境与前提条件

- Node.js 20 及以上版本（包含 `npm`）
- 支持 WebGL 2 与 Pointer Lock API 的现代桌面浏览器

## 安装与使用方法

当前处于初始护栏配置阶段，`package.json` 与游戏源代码将在下一步创建。完成初始化后，可使用以下命令安装依赖、启动与构建：

```bash
npm install
npm run dev
npm run build
```

## 配置项与环境变量

无需配置 API 密钥或 `.env` 文件。所有游戏设置均仅在客户端本地处理。

## 注意事项与限制

- 当前处于游戏本体实现前的初始配置阶段，后续将随功能开发同步更新本 README 与 `docs/SPEC.md`。
- 由于第一人称视角依赖 Pointer Lock API，运行环境需配备桌面鼠标与键盘。
- 设置数据计划仅保存在浏览器的 `localStorage` 中，不向外部服务器发送任何数据。

## 开发者文档

- [AGENTS.md](AGENTS.md)：项目结构、约束与编码规范（日语）
- [docs/SPEC.md](docs/SPEC.md)：已实现功能规范（日语）
- [docs/DECISIONS.md](docs/DECISIONS.md)：设计决策、非目标与待办清单（日语）
- [docs/VERIFY.md](docs/VERIFY.md)：验证与冒烟测试步骤（日语）
