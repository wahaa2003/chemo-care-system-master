# Nuxt Minimal Starter

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install

# bun
bun install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm dev

# yarn
yarn dev

# bun
bun run dev
```

## Production

Build the application for production:

```bash
# npm
npm run build

# pnpm
pnpm build

# yarn
yarn build

# bun
bun run build
```

Locally preview production build:

```bash
# npm
npm run preview

# pnpm
pnpm preview

# yarn
yarn preview

# bun
bun run preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## 照護聯絡電話

在環境設定中填入 `NUXT_PUBLIC_CARE_PHONE`，使用經確認的照護專線號碼。介面顯示與撥號皆使用此設定。未設定或格式不符時，照護專線入口會隱藏，緊急警示仍提供 119。靜態部署時請在建置環境設定此值後重新建置。

病人首頁的護理師電話讀取 `patients/{uid}` 的 `assignedNursePhone` 字串欄位。請在 Firestore 後台指派護理師時，同步填入經確認的電話；變更指派時也需更新此欄位。
