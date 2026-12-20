# AGENTS.md

AIエージェントおよび開発者向けのプロジェクト共通規約です。コードやドキュメントを変更する前に、本ファイルと `docs/` 配下を必ず確認してください。

---

## 1. Project Core（地図と絶対制約）

### プロジェクト概要
- **名称**: `f_fps`
- **種別**: `standard`（ブラウザで動作する 3D FPS ゲーム／クライアント完結 Web アプリ）
- **技術スタック**: TypeScript（`strict: true`）+ Vite + Three.js（WebGL）+ Pointer Lock API + Web Audio API + HTML/CSS HUD オーバーレイ
- **外部通信**: なし（外部 API キー・バックエンドサーバー不使用）

### ディレクトリ構成
現在は初期ガードレールセットアップ段階です。ソースコード本体は実装フェーズで下記の標準構成に沿って作成します。

```text
.
├── .gitignore                        # 環境変数・ビルド生成物・一時ファイル等の除外設定
├── AGENTS.md                         # 本ファイル（プロジェクト地図・絶対制約・実装規約）
├── docs/
│   ├── SPEC.md                       # 実装済み機能・画面・操作・保存データの正本
│   ├── DECISIONS.md                  # 設計判断ログ・Non-Goals・改善バックログ
│   └── VERIFY.md                     # 変更後の動作確認・スモークテスト手順
├── README.md / README.ja.md / README.zh-CN.md  # 英・日・中の3言語同期 README
├── index.html                        # [予定] エントリ HTML（Canvas と HUD コンテナ）
├── package.json                      # [予定] 依存関係・npm スクリプト定義
├── tsconfig.json                     # [予定] TypeScript 設定（strict: true）
├── vite.config.ts                    # [予定] Vite ビルド設定
├── public/                           # [予定] 静的アセット（テクスチャ・音声等）
└── src/                              # [予定] アプリケーション本体
    ├── main.ts                       # 起動処理・各モジュールの組み立て
    ├── config/                       # 定数・設定型・storageKeys.ts
    ├── core/                         # ゲームループ・状態管理・入力・設定ストア
    ├── world/                        # マップ・ライティング・コリジョン
    ├── entities/                     # プレイヤー・敵・弾丸等のエンティティ
    ├── weapons/                      # 武器パラメータ・射撃／リロード処理
    ├── audio/                        # Web Audio API 効果音生成・再生
    └── ui/                           # タイトル／ポーズ／リザルト／HUD 表示更新
```

### 詳細ドキュメント参照先
- **機能・画面・操作・保存データの仕様**: `docs/SPEC.md`
- **設計判断・Non-Goals（実装しない機能）・改善バックログ**: `docs/DECISIONS.md`
- **変更後の動作確認・スモークテスト手順**: `docs/VERIFY.md`

### 絶対禁止事項（Guardrails）
1. **秘密情報を直書きしない**: APIキー・トークン・パスワード等をソースコード、設定ファイル、ドキュメントに書かない。
2. **個人パスを書かない**: ユーザー名を含む絶対パスなど、特定の PC に固有のパスをリポジトリ内ファイルに書かない。
3. **`.agents/`・`.claude/` を作らない**: 環境依存のフック設定やローカル専用ディレクトリはリポジトリに含めない（公開クリーン構成を維持する）。
4. **Non-Goals を無断実装しない**: `docs/DECISIONS.md` で非実装と定めた機能、および「ユーザー確認待ち」の機能は、承認なく追加しない。
5. **フレームレート劣化・メモリリークを招く実装をしない**: `requestAnimationFrame` ループ内で毎フレーム `new THREE.Vector3()` 等のオブジェクトを大量生成したり、変化のない DOM を毎フレーム書き換えたりしない。一時オブジェクトは再利用し、不要になった Three.js の `Geometry` / `Material` / `Texture` は必ず `dispose()` する。
6. **ドキュメントを同期する**: 機能・UI・操作方法・設定項目などユーザー可視の変更を行った場合は、完了前に `docs/SPEC.md` および `README.md` / `README.ja.md` / `README.zh-CN.md` を同期更新する。

---

## 2. Coding & UI Conventions（実装規約）

### 命名規則
| 対象 | Do（推奨） | Don't（禁止） |
|---|---|---|
| ファイル名（`src/**/*.ts`） | `camelCase.ts`（例: `gameLoop.ts`, `playerController.ts`, `storageKeys.ts`） | `GameLoop.ts` や `player_controller.ts` の混在 |
| 型・クラス・インターフェース | `PascalCase`（例: `PlayerController`, `WeaponConfig`） | 小文字始まり・アンダースコア区切り |
| 関数・変数・メソッド | `camelCase`（例: `updateMovement`, `raycastHit`） | `snake_case` との混在 |
| 定数 | `UPPER_SNAKE_CASE`（例: `MAX_PITCH_RAD`, `DEFAULT_FOV`） | マジックナンバーの直書き |
| CSS クラス・カスタムプロパティ | `kebab-case`（役割プレフィックス: ゲーム中 `hud-*`、メニュー `menu-*`） | `camelCase` と `kebab-case` の混在 |
| ストレージキー | `'f_fps:<snake_case>'` 形式を `src/config/storageKeys.ts` の `STORAGE_KEYS` に集約 | 各ファイルへのキー文字列直書き |

### 状態管理の正本
- ゲーム進行状態（`phase`: `'title' | 'playing' | 'paused' | 'gameover'`、HP、弾薬、スコア、ウェーブ等）の正本は `src/core/` の状態管理モジュールに一元化する。
- 3D シーン更新層と HUD 表示層は正本の状態を参照またはイベント購読して描画のみを行い、DOM 側からゲーム状態を直接書き換えない。
- マウス感度・音量等の永続設定は専用の設定ストア経由でのみ `localStorage` へ読み書きし、読み込み時の JSON 破損や型不正では安全なデフォルト値へフォールバックする。

### UIトーン・HUD 干渉回避基準
- **トーン**: ミニマル・タクティカルダーク調（高視認性・低ノイズ）。
- **配色**: ルート CSS 変数（`--hud-bg`, `--hud-fg`, `--hud-accent`, `--hud-warning`, `--hud-danger`）に集約し、個別ルールへの16進カラー直書きを極力避ける。
- **余白・サイズ**: `4px` / `8px` の倍数を基準とする。
- **Pointer Lock 干渉回避**: プレイ中の HUD レイヤーは `pointer-events: none` を基本とし、WebGL Canvas のクリック射撃・Pointer Lock 取得を妨げない。タイトル・ポーズ・リザルト等の操作パネル表示時のみ、該当パネルを `pointer-events: auto` にする。

### ファイル分割の閾値
- 1ファイル **300行目安**。超えそうな場合は `core/`・`world/`・`entities/`・`weapons/`・`audio/`・`ui/` の責務単位で分割する。
- 機能追加と大規模な分割・リファクタリングは同一作業に混ぜず、別タスクとして実施する。
