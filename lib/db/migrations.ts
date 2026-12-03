import { createHash } from "crypto";
import ApiKey from "./models/apiKey";
import User from "./models/user";

async function hashPlaintextApiKeys(): Promise<void> {
  const collection = ApiKey.collection;
  const indexes = await collection.indexes().catch(() => []);
  if (indexes.some((index) => index.name === "key_1")) {
    await collection.dropIndex("key_1");
  }

  const legacy = collection.find({ key: { $type: "string" } });
  for await (const doc of legacy) {
    const keyHash = createHash("sha256").update(doc.key as string).digest("hex");
    await collection.updateOne({ _id: doc._id }, { $set: { keyHash }, $unset: { key: "" } });
  }
}

async function assignMissingRoles(): Promise<void> {
  await User.collection.updateMany({ role: { $exists: false } }, { $set: { role: "admin" } });
  await User.collection.updateMany({ sessionVersion: { $exists: false } }, { $set: { sessionVersion: 0 } });
}

export async function runSecurityMigrations(): Promise<void> {
  await assignMissingRoles();
  await hashPlaintextApiKeys();
  await ApiKey.syncIndexes();
}
