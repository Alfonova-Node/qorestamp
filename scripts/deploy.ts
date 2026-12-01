/**
 * deploy.ts - deploy QoreStamp to the QoreChain EVM Engine and exercise it:
 * stamp a content hash, verify it, and read the registry state.
 *
 * Uses @qorechain/evm:
 *   - createEvmClient({ endpoints })   -> a viem-backed client (chain id auto-detected)
 *   - deployContract(walletClient, ..) -> deploy and get the tx hash
 *   - readContract / writeContract     -> typed reads and writes
 *   - evmWindowStatus (./window)       -> prove the PQ authorisation window is live
 *
 * Requirements (see README):
 *   - QORE_EVM_RPC_URL pointing at a reachable QoreChain EVM JSON-RPC endpoint.
 *   - QORE_EVM_PRIVATE_KEY for a funded EVM account (0x-prefixed, 32 bytes)
 *     whose post-quantum key is registered and whose EVM window is open.
 */
import {
  createEvmClient,
  deployContract,
  evmAccountFromPrivateKey,
  readContract,
  writeContract,
} from "@qorechain/evm";
import { evmWindowStatus, toQorAddress } from "@qorechain/evm/window";
import { createHash } from "node:crypto";
import { keccak256, type Address, type Hex } from "viem";

import { qoreStampAbi, qoreStampBytecode } from "../contracts/QoreStamp.artifact.js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main(): Promise<void> {
  const evmRpc = process.env.QORE_EVM_RPC_URL ?? "http://localhost:8545";
  const privateKey = requireEnv("QORE_EVM_PRIVATE_KEY") as Hex;
  const rest = process.env.QORE_REST_URL ?? "https://api-testnet.qore.host";

  const client = await createEvmClient({ endpoints: { evmRpc } });
  const account = evmAccountFromPrivateKey(privateKey);
  const wallet = client.getWalletClient(account);

  console.log(`network:  QoreChain EVM (chain id ${await client.getChainId()})`);
  console.log(`deployer: ${account.address}`);

  // Show the post-quantum authorisation window state before spending anything.
  const qorAddr = toQorAddress(account.address);
  const win = await evmWindowStatus({ rest, address: qorAddr });
  console.log(
    `pq window: found=${win.found} live=${win.live} remaining_txs=${win.remainingTxs} remaining_uqor=${win.remainingValue}`,
  );
  if (!win.live) {
    throw new Error("EVM authorisation window is not live - open one first (MsgOpenEVMWindow).");
  }

  // Deploy.
  console.log(`\nDeploying QoreStamp()...`);
  const deployHash = await deployContract(wallet, {
    abi: qoreStampAbi,
    bytecode: qoreStampBytecode as Hex,
  });
  const receipt = await client.publicClient.waitForTransactionReceipt({
    hash: deployHash,
  });
  const contract = receipt.contractAddress;
  if (!contract) {
    throw new Error("Deployment receipt did not include a contract address.");
  }
  console.log(`deployed: ${contract} (tx ${deployHash})`);

  // The demo payload: a real content commitment. keccak256(sha256(content)):
  // sha256 gives the portable fingerprint users already know, keccak256 is
  // what the EVM stores natively.
  const content = process.env.QORE_STAMP_CONTENT ?? "QoreStamp genesis stamp";
  const sha = ("0x" + createHash("sha256").update(content).digest("hex")) as Hex;
  const stampHash = keccak256(sha);
  const memo = process.env.QORE_STAMP_MEMO ?? "QoreStamp genesis";

  console.log(`\nStamping keccak256(sha256("${content}")) = ${stampHash}`);
  const stampTx = await writeContract(wallet, {
    address: contract as Address,
    abi: qoreStampAbi,
    functionName: "stamp",
    args: [stampHash, memo],
    account: wallet.account ?? null,
    chain: wallet.chain,
  });
  await client.publicClient.waitForTransactionReceipt({ hash: stampTx });
  console.log(`stamped:   tx ${stampTx}`);

  // Verify: read the stamp back.
  const rec = (await readContract(client.publicClient, {
    address: contract as Address,
    abi: qoreStampAbi,
    functionName: "verify",
    args: [stampHash],
  })) as [boolean, Address, bigint, bigint, string];
  console.log(`verify:    exists=${rec[0]} stamper=${rec[1]} ts=${rec[2]} block=${rec[3]}`);
  console.log(`memo:      "${rec[4]}"`);

  const total = await readContract(client.publicClient, {
    address: contract as Address,
    abi: qoreStampAbi,
    functionName: "totalStamps",
  });
  console.log(`totalStamps: ${total}`);
  console.log("\nDone.");
}

main().catch((err: unknown) => {
  console.error("\nDeploy failed.");
  console.error(
    "Check QORE_EVM_RPC_URL is reachable and QORE_EVM_PRIVATE_KEY funds an account with a live EVM window.",
  );
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
