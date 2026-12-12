/**
 * Seed a local demo account and three runnable workflows.
 *
 * Safe to run repeatedly: the account is upserted by email and workflows are
 * only created when the account has none. Credentials come from DEMO_EMAIL and
 * DEMO_PASSWORD, with development-only defaults.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { TEMPLATES, seedGraph } from "../src/lib/workflows/templates";

const prisma = new PrismaClient();

const email = (process.env.DEMO_EMAIL ?? "demo@confluence.local").toLowerCase();
const password = process.env.DEMO_PASSWORD ?? "confluence-demo";
const name = process.env.DEMO_NAME ?? "Demo User";

async function main() {
  if (password.length < 10) {
    throw new Error("DEMO_PASSWORD must be at least 10 characters");
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      passwordHash: await hashPassword(password),
      settings: { create: {} },
    },
    select: { id: true, email: true },
  });

  const count = await prisma.workflow.count({ where: { userId: user.id } });
  if (count > 0) {
    console.log(`Demo account already has ${count} workflows; nothing to do.`);
    console.log(`Sign in with ${email} / ${password}`);
    return;
  }

  const starters = [
    {
      name: "Welcome workflow",
      description:
        "A minimal input → response graph. Run it to see how values move.",
      graph: seedGraph(),
    },
    ...TEMPLATES.map((template) => ({
      name: template.name,
      description: template.description,
      graph: template.graph,
    })),
  ];

  for (const starter of starters) {
    await prisma.workflow.create({
      data: {
        userId: user.id,
        name: starter.name,
        description: starter.description,
        graph: starter.graph as unknown as Prisma.InputJsonValue,
      },
    });
  }

  console.log(`Created ${starters.length} workflows for ${user.email}.`);
  console.log(`Sign in with ${email} / ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
