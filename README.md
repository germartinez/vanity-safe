# HexFlex

**Flex your hex.**

HexFlex generates Safe smart accounts whose address starts or ends the way you want:
`0xc01dc0ffee...`, `0x0ff1c1a1...`, `0xbe570fa11...`, etc. Pick the characters, add your signers, and deploy on
over 140 networks at the same address.

- **Fast:** your GPU can check hundreds of millions of addresses per second, right in the
  browser.
- **Nothing to steal:** it never creates or asks for a private key. The signers you choose
  own the account.
- **No server:** addresses are generated on your device.
- **Better together:** share a link and let your other devices help with the computation.

## Requirements

- Node.js 26 or newer (`.nvmrc` pins it; run `nvm use` or `fnm use`)

## Development

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

Phone wallets connect through WalletConnect, which needs a free project ID from
[dashboard.reown.com](https://dashboard.reown.com). Copy `.env.example` to `.env` and
set `VITE_WALLETCONNECT_PROJECT_ID`. Without it, the app offers browser wallets only.

## How it's put together

A Safe's address follows from its settings and a number, the salt nonce. The app tries
nonces until the address has the prefix or suffix asked for. Workers do the trying, on the
GPU (WebGPU) or the CPU (WebAssembly), so the page stays responsive. Everything runs in the
browser and there is no server.

```
src/
  app/          The page: layout, views, header, background, styles
  features/     One folder per part of the page
    design/       The account form
    generate/     Generating: the card, and useGeneration behind it
    accounts/     The generated accounts and their deployment details
    ideas/        Words to use as a prefix
    speed-test/   How fast this device is
  wallet/       Connecting; loaded as a separate chunk
    network/      Choosing the network, and its icons
    deploy/       Deploying an account, and links to it
  components/   Shared pieces; ui/ has the basic ones, from shadcn
  hooks/        Shared hooks
  stores/       State shared across features
  search/       WorkerManager, which runs the workers
    cpu/          The WebAssembly search
    gpu/          The WebGPU search
  account/      The account being designed: form values, validation, share links
  safe/         Safe's contracts, networks, address calculation and decoding
  lib/          General helpers: formatting, storage, pagination
assembly/       Source of the WebAssembly search
```

## Scripts

| Script               | What it does                                         |
| -------------------- | ---------------------------------------------------- |
| `npm run dev`        | Start the Vite dev server                            |
| `npm run build`      | Typecheck and build for production into `dist/`      |
| `npm run preview`    | Serve the production build locally                   |
| `npm test`           | Run Vitest in watch mode                             |
| `npm run test:run`   | Run the test suite once                              |
| `npm run lint`       | Lint with oxlint                                     |
| `npm run format`     | Format with Prettier                                 |
| `npm run build:wasm` | Rebuild the CPU search after changing `assembly/`    |
| `npm run check`      | Typecheck, lint, format check and tests (same as CI) |

## Formatting

Prettier formats the code. It runs automatically:

- **On commit:** a pre-commit hook formats staged files. It is installed by
  `npm install`; run `npx simple-git-hooks` once if you cloned before it existed.
- **On save:** install the recommended editor extensions (Prettier and oxc) and
  enable format on save.

`npm run format` formats everything by hand.

## Deployment

Every push to `master` runs CI and deploys `dist/` to GitHub Pages
(Settings → Pages → Source: **GitHub Actions**). Production builds use the
`/vanity-safe/` base path to match the Pages URL.
