# AGENTS.md

AIエージェントおよび開発者向けのプロジェクト共通規約です。コードやドキュメントを変更する前に、本ファイルと `docs/` 配下を必ず確認してください。

---

## 1. Project Core（地図と絶対制約）

### プロジェクト概要
- **名称**: `f_fps`（画面表示名: `WILDLANDS FPS`）
- **種別**: `standard`（ブラウザで動作する 3D バトルロイヤル FPS/TPS Web アプリ）
- **技術スタック**: TypeScript（`strict: true`）+ Vite + Three.js（WebGL）+ Pointer Lock API + Touch Events + Web Audio API + HTML/CSS HUD オーバーレイ
- **外部通信**: なし（外部 API キー・バックエンドサーバー不使用）

### ディレクトリ構成
```text
.
├── .gitignore                        # 環境変数・ビルド生成物・一時ファイル等の除外設定
├── AGENTS.md                         # 本ファイル（プロジェクト地図・絶対制約・実装規約）
├── index.html                        # エントリ HTML（Canvas・HUD・タッチパッド・メニュー UI）
├── package.json                      # 依存関係（three / vite / typescript）・npm スクリプト
├── tsconfig.json                     # TypeScript 設定（strict: true）
├── vite.config.ts                    # Vite ビルド設定（base: './'）
├── docs/
│   ├── SPEC.md                       # 実装済み機能・画面・操作・保存データの正本
│   ├── DECISIONS.md                  # 設計判断ログ・Non-Goals・改善バックログ
│   └── VERIFY.md                     # 変更後の動作確認・スモークテスト手順
├── README.md / README.ja.md / README.zh-CN.md  # 英・日・中の3言語同期 README
└── src/
    ├── main.ts                       # 起動処理・レンダラ初期化・メインループ
    ├── styles/
    │   └── main.css                  # タクティカルダーク HUD / メニュー / タッチ操作スタイル
    ├── config/
    │   ├── storageKeys.ts            # localStorage キー定義（STORAGE_KEYS）
    │   ├── gameTypes.ts              # 状態・武器・設定・CombatantIntent 型定義
    │   └── gameConstants.ts          # マップ・武器・安全地帯・車両・補給物資定数
    ├── audio/
    │   └── soundManager.ts           # Web Audio API 効果音シンセ（銃声・車両エンジン等）
    ├── core/
    │   ├── settingsStore.ts          # 設定・ベスト記録の localStorage 読み書き
    │   ├── inputController.ts        # PC（Pointer Lock / キーボード）＋モバイル仮想パッド入力統合
    │   ├── cameraController.ts       # TPP / FPP 切替・ADS ズーム・スコープ・車両／降下カメラ
    │   └── matchController.ts        # ゲーム進行状態（GamePhase）と試合ループの正本
    ├── world/
    │   ├── terrainAndColliders.ts    # 起伏地形・水面・ライティング・AABB 当たり判定／レイキャスト
    │   ├── worldBuilder.ts           # 5拠点の進入可能建物・監視塔・コンテナ・岩／木生成
    │   ├── safeZoneSystem.ts         # 5段階収縮の安全地帯／電磁エリア描画とダメージ判定
    │   └── lootAndAirdropSystem.ts   # 物資・デスボックス・補給物資（赤煙・AWM）生成と取得
    ├── entities/
    │   ├── characterRig.ts           # 人型 3D モデル・装備可視化・パラシュート・FPP 武器ビューモデル
    │   ├── combatant.ts              # プレイヤー／AI 共通の Combatant シミュレーション
    │   ├── vehicleSystem.ts          # 運転可能なオフロード車両（6台）・乗車／衝突／爆発処理
    │   └── botBrainSystem.ts         # AI ボット 24体の降下・物資回収・収縮移動・索敵・戦闘 AI
    ├── weapons/
    │   ├── weaponCatalog.ts          # 武器カタログ（素手・M4A1・UZ-9・Kar-98・M870・AWM）
    │   └── shootingSystem.ts         # 弾道レイキャスト・トレースプール・防具軽減・車両被弾
    └── ui/
        ├── minimapRenderer.ts        # 2D Canvas ミニマップ・拡大マップ描画
        ├── hudController.ts          # 差分更新型 HUD 表示（HP・弾薬・警告・スコープ・タッチ表示）
        └── menuController.ts         # タイトル・ポーズ・設定・リザルト画面制御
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
| ファイル名（`src/**/*.ts`） | `camelCase.ts`（例: `matchController.ts`, `storageKeys.ts`） | `MatchController.ts` や `match_controller.ts` の混在 |
| 型・クラス・インターフェース | `PascalCase`（例: `Combatant`, `WeaponDef`） | 小文字始まり・アンダースコア区切り |
| 関数・変数・メソッド | `camelCase`（例: `updateGameplay`, `raycast`） | `snake_case` との混在 |
| 定数 | `UPPER_SNAKE_CASE`（例: `MAX_PITCH_RAD`, `DEFAULT_FOV`） | マジックナンバーの直書き |
| CSS クラス・カスタムプロパティ | `kebab-case`（役割プレフィックス: ゲーム中 `hud-*`、メニュー `menu-*`） | `camelCase` と `kebab-case` の混在 |
| ストレージキー | `'f_fps:<snake_case>'` 形式を `src/config/storageKeys.ts` の `STORAGE_KEYS` に集約 | 各ファイルへのキー文字列直書き |

### 状態管理の正本
- ゲーム進行状態（`phase`: `'title' | 'dropping' | 'playing' | 'paused' | 'gameover'`、HP、弾薬、撃破数、生存数等）の正本は `src/core/matchController.ts` に一元化する。
- 将来のオンラインマルチプレイ拡張を見据え、操作入力（`CombatantIntent`）とキャラクター処理（`Combatant`）を分離し、ローカル入力・AI ボット・将来のリモート受信で同一のシミュレーション層を使う。
- 永続設定・ベスト記録は `src/core/settingsStore.ts` 経由でのみ `localStorage` に読み書きし、破損データでは安全なデフォルト値へフォールバックする。

### UIトーン・HUD 干渉回避基準
- **トーン**: ミニマル・タクティカルダーク調（高視認性・低ノイズ）。
- **配色**: `src/styles/main.css` のルート CSS 変数（`--hud-bg`, `--hud-fg`, `--hud-accent`, `--hud-warning`, `--hud-danger`）に集約する。
- **余白・サイズ**: `4px` / `8px` の倍数を基準とする。
- **Pointer Lock / タッチ干渉回避**: `#hud-root` は `pointer-events: none` を基本とし、タッチボタン・仮想ジョイスティック・表示中の `.menu-overlay` パネルのみ `pointer-events: auto` にする。モバイル右画面カメラ操作は `<canvas>` の `touch*` イベントに直接バインドし、PC のマウスクリック・Pointer Lock を妨げない。

### ファイル分割の閾値
- 1ファイル **300行目安**。超えそうな場合は `core/`・`world/`・`entities/`・`weapons/`・`audio/`・`ui/` の責務単位で分割する。現状 300 行をやや超えるファイル（`matchController.ts` 等）の分割リファクタリングは、`docs/DECISIONS.md` バックログに沿って機能追加とは別作業で実施する。
