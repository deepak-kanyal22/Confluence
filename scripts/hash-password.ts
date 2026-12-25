import { hashPassword } from "../src/lib/auth/password";

const PREFIX = "scrypt-b64:";

async function main() {
  const password = process.argv[2];
  if (!password || password.length < 12) {
    console.error("Usage: npm run auth:hash -- 'YourStrongPassword'");
    console.error("Use at least 12 characters.");
    process.exit(1);
  }

  const hash = await hashPassword(password);
  // Encode so `.env` loaders never expand the `$` separators in the hash.
  console.log(`${PREFIX}${Buffer.from(hash, "utf8").toString("base64")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
