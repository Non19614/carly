#!/usr/bin/env node
/**
 * Pillar 1c — Mint real testnet xUDT on CKB Testnet & run UDT Hold + Settle on Fiber.
 * Uses buyer's testnet key file from disk without ever printing or logging it.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ccc } from "@ckb-ccc/core";

const FIXTURE_DIR = path.resolve("fixtures/pillar1");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });

async function mintTestnetUdt() {
  const client = new ccc.ClientPublicTestnet();
  const keyHex = "0x" + fs.readFileSync("nodes/buyer/ckb/key", "utf8").trim();
  const signer = new ccc.SignerCkbPrivateKey(client, keyHex);
  const lock = (await signer.getRecommendedAddressObj()).script;
  const ownerLockHash = lock.hash();

  // Official testnet xUDT script
  const xudtInfo = await client.getKnownScript(ccc.KnownScript.XUdt);
  const udtTypeScript = ccc.Script.from({
    codeHash: xudtInfo.codeHash,
    hashType: xudtInfo.hashType,
    args: ownerLockHash + "00000000", // 32-byte owner lock hash + 4-byte flags (0 = standard)
  });

  // Mint 1,000,000,000,000 base units (1,000,000.000000 tUSD)
  const mintAmount = 1_000_000_000_000n;
  const tx = ccc.Transaction.from({
    outputs: [
      {
        lock,
        type: udtTypeScript,
      },
    ],
    outputsData: [ccc.numLeToBytes(mintAmount, 16)],
  });
  await tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.XUdt);
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 2000);
  const txHash = await signer.sendTransaction(tx);
  console.log("Minted testnet xUDT txHash:", txHash);

  // Wait for committed
  for (let i = 0; i < 60; i++) {
    const res = await client.getTransaction(txHash);
    if (res?.status === "committed") {
      console.log("Testnet xUDT mint committed!");
      break;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }

  const out = {
    txHash,
    udtTypeScript: {
      code_hash: udtTypeScript.codeHash,
      hash_type: udtTypeScript.hashType,
      args: udtTypeScript.args,
    },
    cellDep: xudtInfo.cellDeps[0],
  };
  fs.writeFileSync(path.join(FIXTURE_DIR, "1c_udt_mint.json"), JSON.stringify(out, null, 2));
  console.log("UDT type script:", JSON.stringify(out.udtTypeScript));
}

mintTestnetUdt().catch((err) => {
  console.error(err);
  process.exit(1);
});
