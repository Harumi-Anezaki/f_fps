# VERIFY.md — 動作確認・スモークテスト手順

コードやドキュメントを変更したら、完了前に以下の手順を確認してください。

---

## 1. 静的チェック・ビルド確認

> **Windows PowerShell の補足**: ExecutionPolicy により `npm.ps1` / `npx.ps1` がブロックされる環境では、`npm.cmd` / `npx.cmd` を使用してください。

### 1-1. 型チェック・ビルド（`package.json` 作成後に有効）
```bash
npm run typecheck
# または
npx tsc --noEmit

npm run build
```
エラー・型不整合なく完了することを確認します。

### 1-2. 秘密情報の検査（常時）
```bash
# 全ファイル（未追跡含む）
python "$HOME/.gemini/config/scripts/check_secrets.py" --all

# ステージ済みの変更
python "$HOME/.gemini/config/scripts/check_secrets.py" --staged
```
どちらも `No hardcoded secrets detected.` と表示されることを確認します。

---

## 2. ブラウザ動作確認（スモークテスト項目）

`npm run dev` でローカルサーバーを起動し、ブラウザで以下を確認します（ゲーム本体実装後に適用）。

- [ ] 起動時にブラウザコンソールへエラー・未処理例外が出ていない
- [ ] 画面クリックで Pointer Lock が開始され、`Esc` で解除およびポーズ画面へ遷移できる
- [ ] プレイヤー移動・視点操作・射撃判定・リスタートの一連のゲームループが破綻なく動作する
- [ ] 数分間のプレイおよびリスタートの繰り返しで、急激な FPS 低下（オブジェクト未破棄によるメモリリーク）が起きない
- [ ] ウィンドウサイズ変更時に Canvas 解像度とカメラアスペクト比が崩れない
- [ ] プレイ中 HUD が Canvas のクリック射撃・Pointer Lock 取得を妨げない

---

## 3. ドキュメント同期チェック

- [ ] 機能・UI・操作方法・設定項目を変更した場合、`docs/SPEC.md` と `README.md` / `README.ja.md` / `README.zh-CN.md` を同じ内容で更新した
- [ ] 3言語 README の見出し構成・箇条書き数・コードブロックが1対1で揃っている
- [ ] リポジトリ内ファイルに秘密情報・ローカル PC 固有の個人パスが含まれていない
- [ ] `.agents/`・`.claude/` フォルダがリポジトリ内に作成されていない
- [ ] バックログ項目に対応した場合、`docs/DECISIONS.md` の「状態」を更新した
