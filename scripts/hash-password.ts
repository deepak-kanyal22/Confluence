import { hashPassword } from "../src/lib/auth/password";

async function main() {
  const password = process.argv[2];
  if (!password || password.length < 12) {
    console.error("Usage: npm run auth:hash -- 'YourStrongPassword'");
    console.error("Use at least 12 characters.");
    process.exit(1);
  }

  console.log(await hashPassword(password));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
