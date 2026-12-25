import { Buffer } from "node:buffer";

// Ключи доступа к CRM хранятся в базе только в зашифрованном виде; ключ шифрования — в секретах проекта.
async function cryptoKey(): Promise<CryptoKey> {
  const secret = process.env["CRM_SECRET_KEY"];
  if (!secret) throw new Error("CRM_SECRET_KEY is not set");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(value: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cryptoKey(), new TextEncoder().encode(value));
  return Buffer.concat([Buffer.from(iv), Buffer.from(cipher)]).toString("base64");
}

export async function decryptSecret(stored: string): Promise<string> {
  const bytes = new Uint8Array(Buffer.from(stored, "base64"));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, await cryptoKey(), bytes.slice(12));
  return new TextDecoder().decode(plain);
}
