# Contributing

Thanks for taking a look at Confluence. This project is a self-hosted visual
workflow builder, so changes should keep the local-first setup working without
external services.

## Development setup

```bash
npm install
cp .env.example .env
# set AUTH_SECRET to a 32+ byte random string
npm run db:migrate
npm run db:seed      # optional demo data
npm run dev
```

## Before opening a pull request

Run all four gates:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

If you changed the Prisma schema, add a migration with
`npx prisma migrate dev --name <change>` and commit the generated SQL. Do not edit
an existing migration that other people may have applied.

## Code conventions

- TypeScript strict mode; no `any` unless it is isolated at a boundary and
  explained.
- Server-only modules import `server-only`. Never import Prisma, `sharp`, `node:*`,
  or environment secrets into a client component.
- Validate every request body with a zod schema in `src/lib/validation.ts`.
- Route handlers must resolve resources by both id and authenticated user id.
- The engine and executors must not import React or Next.js.
- Keep graph state separate from run state: runtime statuses live in the event
  bus and client runtime context, never inside persisted node data.
- New node types need: a definition and ports in `src/lib/nodes/definitions.ts`,
  an executor in `src/lib/nodes/executors/`, registration in
  `src/lib/nodes/executors/index.ts`, a canvas preview/inspector branch, and a
  test for its pure logic.
- Prefer small, typed helpers over duplicated Prisma mapping.

## Tests

Tests are Vitest and run in Node. Pure logic (graph rules, scheduler, validation,
formatting, node ports) is tested directly with an in-memory recorder; tests must
not touch the developer database.

Run a single file:

```bash
npx vitest run src/lib/graph/analysis.test.ts
```

## Commits and pull requests

- Keep commits focused and use conventional prefixes (`feat`, `fix`, `test`,
  `docs`, `chore`).
- Describe the user-visible change and the reason, not just the files touched.
- Do not commit `.env`, `.data`, `prisma/*.db`, or generated build output.
- Include screenshots for canvas or layout changes when possible.

## Security

Please do not open a public issue for a vulnerability. Report it privately to the
repository owner with reproduction steps and the affected route or component.

## License

By contributing you agree that your contribution is licensed under the MIT
License in [LICENSE](../LICENSE).
