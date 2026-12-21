# SPEC.md — 実装済み機能の仕様書

本ファイルは**現在実装されている仕様のみ**を記録する正本です。

---

## 1. 基本情報

| 項目 | 内容 |
|---|---|
| プロジェクト名 | `f_fps`（画面表示名: `WILDLANDS FPS`） |
| 種別 | `standard`（ブラウザ 3D バトルロイヤル FPS/TPS Web アプリ） |
| 技術スタック | TypeScript（`strict: true`）+ Vite + Three.js（WebGL）+ Pointer Lock API + Touch Events + Web Audio API |
| 外部通信 | なし（外部 API・バックエンドサーバー不使用） |
| 対戦構成 | 25名（プレイヤー 1名 + AI ボット 24体。AI 同士も交戦し最後の 1名まで生存競争） |
| 保存データ | ブラウザ `localStorage`（設定・自己ベスト記録） |

## 2. 実装済み機能一覧

| 機能 | 概要 | 主なファイル |
|---|---|---|
| 輸送機降下 & パラシュート | ランダムな航路を飛ぶ輸送機から任意のタイミングで降下し、自由落下→パラシュート展開（手動 `[Space]` / 低高度自動）で島に着地 | `src/core/matchController.ts`, `src/entities/combatant.ts` |
| 3D 島マップ & 進入可能建物 | 起伏のある `520m × 520m` の島、海、舗装されていない十字道路、5拠点（中央市街・北倉庫群・南集落・東監視塔・西キャンプ）、ドア・窓付きの進入可能建物、監視塔、コンテナ、木・岩の遮蔽物 | `src/world/terrainAndColliders.ts`, `src/world/worldBuilder.ts` |
| FPP / TPP 視点切替 & ADS | 三人称（肩越し・壁めり込み防止）と一人称（専用武器ビューモデル）を常時切替可能。右クリック / ADS ボタンで FOV ズーム・集弾率向上、スナイパーは 4x スコープ画面表示 | `src/core/cameraController.ts`, `src/entities/characterRig.ts` |
| 武器・弾薬・防具・回復・デスボックス | 素手 + 5種の銃器（`M4A1` / `UZ-9` / `Kar-98` / `M870` / 補給限定 `AWM`）、4種弾薬、Lv1〜Lv3 ヘルメット／防弾チョッキ（見た目反映＆軽減率 20% / 35% / 50%）、救急キット・包帯、撃破時デスボックスドロップ | `src/weapons/weaponCatalog.ts`, `src/weapons/shootingSystem.ts`, `src/world/lootAndAirdropSystem.ts` |
| 車両運転（6台） | 道路沿いに配置されたオフロード車両。乗車・降車、加速／後退／ステアリング／ハンドブレーキ、高速轢き撃破、車両被弾と 0 HP 時の爆発 | `src/entities/vehicleSystem.ts` |
| 補給物資（エアドロップ） | 一定間隔で安全地帯内にパラシュート降下。着地後は赤い煙が立ち上がり、ミニマップ・全体マップに赤ダイヤ表示。`AWM`・Lv3 頭／胴防具・救急キットを入手可能 | `src/world/lootAndAirdropSystem.ts` |
| 安全地帯（電磁エリア）収縮 | 5段階の収縮サイクル。待機時間と収縮時間を繰り返し、円外のプレイヤー・AI は段階別ダメージを受ける | `src/world/safeZoneSystem.ts` |
| AI ボット 24体 | 輸送機からの時間差降下、安全地帯への移動、物資取得（フォールバック拾得あり）、回復、視線判定付きの索敵・ストレイフ射撃 | `src/entities/botBrainSystem.ts` |
| PC & モバイル両対応操作 | PC は Pointer Lock + キーボード／マウス、モバイルは左仮想ジョイスティック + 右画面タッチドラッグ視点 + 専用アクションボタン（設定で自動 / ON / OFF 切替可能） | `src/core/inputController.ts`, `src/ui/hudController.ts` |
| ミニマップ・全体マップ・HUD | 左上ミニマップ（航路・安全地帯・次エリア・車両・補給物資・自機向き）、拡大マップ、コンパス、生存／撃破カウンタ、キルログ、ヒットマーカー、被弾／エリア外エフェクト、車両速度計 | `src/ui/minimapRenderer.ts`, `src/ui/hudController.ts` |
| Web Audio API 効果音 | 武器別銃声、ヒットマーカー／ヘッドショット音、リロード音、拾得音、回復完了音、爆発音、エリア警告音、車両エンジン音（速度連動）、勝利ファンファーレ | `src/audio/soundManager.ts` |

## 3. 武器・防具・回復パラメータ

| ID | 名称 | 弾薬 | 基礎威力 | HS倍率 | 弾倉 | 特殊仕様 |
|---|---|---|---|---|---|---|
| `fists` | 素手 | なし | 24 | 1.5x | ∞ | 近接（射程 2.8m） |
| `ar_m4` | M4A1 アサルト | 5.56mm | 22 | 1.9x | 30 | フルオート・バランス型 |
| `smg_uz` | UZ-9 サブマシンガン | 9mm | 16 | 1.6x | 32 | 高連射・近〜中距離 |
| `sr_kar` | Kar-98 スナイパー | 7.62mm | 66 | 2.3x | 5 | ADS 時 4x スコープ |
| `sg_m870` | M870 ショットガン | 12G | 14 × 8 | 1.5x | 6 | 散弾（8ペレット） |
| `awm_drop` | AWM 補給スナイパー | 7.62mm | 98 | 2.5x | 5 | 補給物資限定・ADS 時 4x スコープ |

- **防具軽減率**: Lv1 = 20%、Lv2 = 35%、Lv3 = 50%（頭はヘルメット、胴は防弾チョッキを適用）
- **回復アイテム**: 救急キット（HP +75 / 2.6秒）、包帯（HP +28 / 1.4秒）

## 4. 画面・状態遷移仕様

| フェーズ (`GamePhase`) | 表示内容 | 主な遷移 |
|---|---|---|
| `title` | 島上空オービット背景、`WILDLANDS FPS` タイトル、ベスト記録、操作一覧、`出撃する` / `設定` | `出撃する` → `dropping` |
| `dropping` | 輸送機追跡カメラ、航路付きミニマップ、降下案内 | `F` / 降下ボタン / 航路終端 → `playing`、`Esc` → `paused` |
| `playing` | 3D 戦闘画面・HUD 一式（FPP/TPP、ADS、運転、マップ展開） | `Esc` / Pointer Lock 解除 → `paused`、生存 1位 or 死亡 → `gameover` |
| `paused` | 一時停止メニュー（再開 / 設定 / 再出撃 / タイトル） | `再開` → `dropping` or `playing` |
| `gameover` | 順位（`#1 勝者！` または `#X / 25`）・撃破数・ダメージ・生存時間 | `もう一度出撃` → `dropping`、`タイトルへ戻る` → `title` |

## 5. 操作仕様（PC / モバイル）

| 操作（PC） | 操作（モバイル仮想パッド） | 動作 |
|---|---|---|
| `WASD` / 矢印キー | 左仮想ジョイスティック | 移動・車両操縦（前方強倒しでダッシュ） |
| マウス移動（Pointer Lock） | 画面右側をタッチドラッグ | 視点操作 |
| 左クリック | `射撃` ボタン（長押し） | 射撃・近接攻撃 |
| 右クリック | `ADS` ボタン（長押し） | 覗き込み / 4x スコープ |
| `Space` | `跳躍` ボタン | ジャンプ / パラシュート展開 / 車両ブレーキ |
| `C` | `屈む` ボタン | しゃがみ切替 |
| `Shift` | ジョイスティック前方強倒し | ダッシュ |
| `F` | `降下/拾う` ボタン | 輸送機降下 / 物資拾得 / 乗車・降車 |
| `R` | `装填` ボタン | リロード |
| `1` / `2` / `3` | `1` / `2` / `素手` ボタン | 武器スロット切替 |
| `4` / `H` | `回復` ボタン | 救急キットまたは包帯を使用 |
| `V` | `視点` ボタン | TPP / FPP 切替 |
| `M` / `Tab` | `マップ` ボタン | 拡大作戦マップ開閉 |
| `Esc` | `停止` ボタン | 一時停止メニュー |

## 6. 設定項目・保存データ仕様（`src/config/storageKeys.ts`）

| 定数名 | 保存キー | 型 | 初期値 | 説明 |
|---|---|---|---|---|
| `STORAGE_KEYS.SETTINGS` | `'f_fps:settings'` | JSON (`GameSettings`) | `{ sensitivity: 1.0, volume: 0.7, defaultPerspective: 'tpp', touchUiMode: 'auto' }` | 感度（0.3〜2.5）、音量（0〜1）、初期視点（`tpp`/`fpp`）、仮想パッド表示（`auto`/`on`/`off`） |
| `STORAGE_KEYS.BEST_RECORD` | `'f_fps:best_record'` | JSON (`BestRecord`) | `{ bestRank: 0, mostKills: 0, wins: 0, matches: 0 }` | 最高順位・最多撃破数・勝利数・総出撃数 |
