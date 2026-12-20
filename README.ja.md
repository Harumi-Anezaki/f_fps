# f_fps

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

TypeScript・Vite・Three.js で構築する、ブラウザ動作の 3D FPS ゲームです。

## 主な機能

- **WebGL 3D 描画（予定）**: Three.js を用いた軽量なブラウザ 3D 空間のレンダリングを行います。
- **一人称視点操作（予定）**: Pointer Lock API によるマウス視点操作と WASD キーによる移動に対応します。
- **効果音再生（予定）**: Web Audio API を用いて射撃音やヒット音などの効果音を再生します。
- **タクティカル HUD（予定）**: プレイ中の操作を妨げない軽量な DOM オーバーレイ HUD を表示します。

## 動作環境・前提条件

- Node.js 20 以上（`npm` を含む）
- WebGL 2 および Pointer Lock API に対応したモダンデスクトップブラウザ

## セットアップ／起動方法

現在は初期ガードレールセットアップ段階のため、`package.json` およびソースコード本体は次工程で作成します。初期構成の実装後は、以下のコマンドで起動・ビルドできます。

```bash
npm install
npm run dev
npm run build
```

## 設定項目・環境変数

APIキーや `.env` ファイルの設定は不要です。ゲーム設定はクライアント側のみで使用します。

## 注意事項・制限事項

- 現在はゲーム本体実装前の初期セットアップ段階です。実装に合わせて本 README と `docs/SPEC.md` を更新します。
- 一人称視点操作（Pointer Lock）の性質上、デスクトップのマウスおよびキーボード環境を前提としています。
- 設定データ等はブラウザの `localStorage` のみに保存する方針であり、外部サーバーへのデータ送信は行いません。

## 開発者向けドキュメント

- [AGENTS.md](AGENTS.md): プロジェクト構成・絶対制約・実装規約
- [docs/SPEC.md](docs/SPEC.md): 実装済み機能の仕様書
- [docs/DECISIONS.md](docs/DECISIONS.md): 設計判断・Non-Goals・改善バックログ
- [docs/VERIFY.md](docs/VERIFY.md): 動作確認・スモークテスト手順
