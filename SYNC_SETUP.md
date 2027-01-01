# BODY COACH 端末間同期セットアップ（PC ⇄ iPhone）

記録をCloudflare Worker + KVに暗号化して保存し、PCとiPhoneで自動同期します。
無料枠で十分です（個人利用の同期は1日数十回程度）。

## 1. Cloudflare Workerを作る（1回だけ・コピペ作業）

1. https://dash.cloudflare.com にログイン
2. 左メニュー「Workers & Pages」→「Create」→「Create Worker」
3. 名前を `body-coach-sync` にして「Deploy」
4. 「Edit code」を開き、中身を全部消して、このリポジトリの `worker/worker.js` の中身を貼り付け →「Deploy」
5. Workerの「Settings」→「Bindings」→「Add」→「KV namespace」
   - Variable name: `SYNC_KV`
   - KV namespace: 「Create new」等で新規作成（名前は `body-coach-sync` など任意）
   - 保存後、もう一度「Deploy」

デプロイされると `https://body-coach-sync.○○.workers.dev` のようなURLが表示されます。これを控えてください。

> wranglerを使う場合: `worker/` フォルダで `npx wrangler kv namespace create SYNC_KV` →
> 表示されたidを `wrangler.toml` に貼る → `npx wrangler deploy`

## 2. アプリに設定する（PCとiPhoneの両方）

1. BODY COACHを開く（ホーム画面のアプリの場合は右上「⟳ 更新」を押して最新版にする）
2. 右上の「☁ 同期」ボタンを押す
3. 同期サーバーURLに、手順1の `https://body-coach-sync.○○.workers.dev` を貼る
4. 合言葉を決めて入力する（PCとiPhoneで**同じ合言葉**。長めがおすすめ）
5. 保存すると同期が始まります。以後は記録するたび・アプリを開くたびに自動同期されます

## 仕組みと注意

- 記録は合言葉から作った鍵でブラウザ内で暗号化（AES-GCM）されてから送信されます。
  Cloudflare側には暗号化されたデータだけが保存され、体重などは読めません。
- 合言葉を忘れると同期データは復元できません（各端末内の記録は残ります）。
  合言葉を変えると別の同期データとして扱われます。
- 同じ記録を両端末で編集した場合は、新しい方を採用します。削除も同期されます。
- オフラインでも記録でき、次にオンラインでアプリを開いたときに同期されます。
