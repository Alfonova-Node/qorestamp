# QoreStamp

**Post-quantum proof-of-existence on QoreChain.**

QoreStamp lets anyone commit a piece of content to the QoreChain blockchain as a
timestamped, tamper-evident proof that *this exact content existed at this block
time, signed by this account*. Because every QoreChain transaction carries a
**hybrid ML-DSA-87 (FIPS 204)** post-quantum signature alongside the classical
secp256k1 one, a QoreStamp record remains verifiable even against a future
quantum adversary that could forge the classical signature alone.

Built for the QoreChain Build Fest (**Quantum Pass** category) from the
`create-qorechain-dapp` starter template (`evm-solidity`), with the **QoreX**
extension wallet and [`@qorechain/evm`](https://github.com/qorechain/qorechain-sdk).

## What it does

- **`stamp(bytes32 contentHash, string memo)`** — commit a keccak256 content
  hash. First stamp wins; re-stamping the same hash reverts, because
  immutability is the point.
- **`verify(bytes32 contentHash)`** — read back who stamped it, when (block
  timestamp + number), and the memo.
- **`totalStamps()` / `stampAt(i)`** — walk the registry in stamping order.

The demo flow stamps `keccak256(sha256(content))`: the inner SHA-256 is the
portable fingerprint users already know from other tools, the outer keccak256
is what the EVM stores natively.

## Repository layout

```
contracts/QoreStamp.sol         the registry contract (MIT)
contracts/QoreStamp.artifact.ts compiled ABI + bytecode (solc 0.8.28)
contracts/Counter.sol           the starter template's example contract, kept
contracts/Counter.artifact.ts   for reference
scripts/deploy.ts               deploy + stamp + verify, via @qorechain/evm
app/index.html                  browser demo that connects the QoreX wallet
app/keccak256.min.js            js-sha3 (MIT) for client-side hashing
```

## Prerequisites

- **Node.js >= 20**.
- A reachable **QoreChain EVM JSON-RPC** endpoint (`QORE_EVM_RPC_URL`). With no
  value set it defaults to `http://localhost:8545`. Point it at the testnet
  (`qorechain-diana`) or mainnet (`qorechain-vladi`) public endpoint, or a
  local node.
- A **funded EVM account** private key (`QORE_EVM_PRIVATE_KEY`, `0x`-prefixed,
  32 bytes). It needs enough QOR to cover gas for the deploy + one write.
- A live **EVM authorisation window** for that account. Every QoreChain
  account holds a post-quantum key, and the chain admits an EVM transaction
  only inside a window that key opened. Use the QoreX extension
  (*Your accounts → EVM access window*) or the SDK's `openEvmWindowMsg`.
  Opening a window advances the account's nonce, so deploy after it lands.

## Setup

```sh
npm install

# configure your endpoint + key
cp .env.example .env
$EDITOR .env
```

`npm run deploy` reads `.env` itself.

Environment variables (see `.env.example`):

| Variable              | Purpose                                          | Default                          |
| --------------------- | ------------------------------------------------ | -------------------------------- |
| `QORE_EVM_RPC_URL`    | EVM JSON-RPC endpoint                            | `http://localhost:8545`          |
| `QORE_REST_URL`       | Native-lane REST endpoint (window status)        | `https://api-testnet.qore.host`  |
| `QORE_EVM_PRIVATE_KEY`| Funded EVM account private key (`0x…`)           | _(required)_                     |
| `QORE_STAMP_CONTENT`  | Content committed by the demo stamp              | `QoreStamp genesis stamp`        |
| `QORE_STAMP_MEMO`     | On-chain memo stored with the demo stamp         | `QoreStamp genesis`              |

## Run

```sh
npm run deploy
```

This prints the post-quantum window status first, then deploys `QoreStamp`,
stamps the demo content, and reads the stamp back:

```
network:  QoreChain EVM (chain id 9800)
deployer: 0x…
pq window: found=true live=true remaining_txs=100 remaining_uqor=40000000

Deploying QoreStamp()...
deployed: 0xd6926a13278b7cbdb37a90473a81a2e991851915 (tx 0xcf4fecd2…)

Stamping keccak256(sha256("QoreStamp genesis - Q-Day 52022 - Alfonova-Node")) = 0x804ef95a…
stamped:   tx 0xacd6be21…
verify:    exists=true stamper=0x… ts=1796138690 block=11094567
memo:      "QoreStamp genesis stamp by Alfonova-Node"
totalStamps: 1
```

## Browser demo

Serve `app/` statically and open it in a browser that has the
[QoreX extension](https://qorechain.io/qorex) installed:

```sh
npx serve app        # or: python3 -m http.server -d app 8080
```

Click **Connect QoreX**, type any content, and stamp it — the transaction is
signed by QoreX with the account's hybrid ML-DSA-87 key. The page hashes
locally (SHA-256 via WebCrypto, keccak256 via js-sha3) so the raw content
never leaves the browser; only its hash goes on-chain.

## Testnet deployment

| | |
|---|---|
| Network | QoreChain testnet `diana` (EVM chain id **9800**) |
| Contract | `0xd6926a13278b7cbdb37a90473a81a2e991851915` |
| Deploy tx | `0xcf4fecd2566665eea510610bf9b03c59891e01025da47840f8a186c4280d1e08` |
| Genesis stamp tx | `0xacd6be21fd26552293ad5667b9d20ab29280aa1924d8108e634f9c0bc911b397` |
| Project address | `qor1lk63wpur526vlkr79v6m3n56gnd580uzgv7mxl` / `0xfdb5170783a2b4cfd87e2b35b8ce9a44db43bf82` |

## License

MIT — see [LICENSE](LICENSE).
