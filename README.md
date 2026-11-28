# DEAD SECTOR: ZERO — 3D Zombie Survival FPS

Three.js + Vite + TypeScript で構築したブラウザ向け本格3DゾンビサバイバルFPSです。  
封鎖都市のランドマークを探索し、新武器や物資を確保しながら押し寄せるゾンビホードを生き延びます。

- **Play Live (GitHub Pages)**: https://reoreoxzkami.github.io/dead-sector-fps/

## 主な特徴

- **探索できる封鎖都市マップ（156m × 156m）**
  - 中央広場、カーゴヤード、検問所、医療テント、脱出ヘリパッドの5エリアで構成
  - プロシージャル生成テクスチャ（アスファルト、ビル窓、コンテナ、バリケード）とリアルタイムミニマップレーダー
  - 光柱付きクレートから新武器・弾薬・回復キット・アーマーを拾得可能
- **4種類の3D武器 & 本格FPSガンプレイ**
  - `1` **M9 Tactical**（ハンドガン / 初期装備）
  - `2` **MP5-K Spec Ops**（サブマシンガン / 高連射・レッドドット）
  - `3` **M870 Breacher**（ショットガン / 8発ペレット拡散）
  - `4` **M4A1 Carbine**（アサルトライフル / 高火力・ホロサイト）
  - ADS（右クリック照準ズーム）、リコイル制御、リロード、ヘッドショット判定（ヒットマーカー＆スコアボーナス）、フラッシュライト搭載
- **4種のゾンビAI & ウェーブ防衛**
  - **Walker**（標準型） / **Runner**（高速ダッシュ型） / **Brute**（高耐久タンク型） / **Spitter**（遠距離酸弾型）
  - ウェーブ間のインターバルで補給クレートが投下
- **Web Audio API プロシージャル効果音**
  - 外部音声ファイル不要で、銃声・リロード音・ヒットマーカー・ゾンビ撃破音・環境音をすべてリアルタイム合成

## 操作方法

| 操作 | 機能 |
| --- | --- |
| `W A S D` | 移動 |
| `Shift` | ダッシュ（スタミナ消費） |
| `Space` / `C` | ジャンプ / しゃがみ |
| `左クリック` | 射撃 |
| `右クリック` | ADS（エイム照準） |
| `R` | リロード |
| `1` - `4` / `マウスホイール` | 武器切替 |
| `F` | フラッシュライト ON/OFF |
| `Esc` | ポーズ / マウス感度設定 |

## ローカル開発

```bash
npm install
npm run dev
```

ビルド確認:

```bash
npm run build
npm run preview
```

## ディレクトリ構成

```text
src/
├── main.ts                 # エントリーポイント・UIイベント接続
├── style.css               # タクティカルHUD・オーバーレイUI
└── game/
    ├── types.ts            # 武器・ゾンビ・共通型定義
    ├── AudioManager.ts     # Web Audio API 効果音シンセサイザー
    ├── TextureFactory.ts   # Canvasベースのプロシージャルテクスチャ生成
    ├── WorldBuilder.ts     # 3D都市マップ・ランドマーク・AABB衝突判定
    ├── WeaponSystem.ts     # 3D武器ビューモデル・ADS・リコイル・射撃処理
    ├── ZombieManager.ts    # 4種ゾンビの3Dモデル・AI・ヘッドショット判定
    ├── PickupManager.ts    # 探索用クレート・光柱ビーコン・アイテム拾得
    ├── ParticleSystem.ts   # 血飛沫・火花・弾道トレーサー
    ├── HUDManager.ts       # HUD更新・ミニマップレーダー・キルフィード
    └── GameEngine.ts       # メインループ・プレイヤー物理・ウェーブ管理
```
