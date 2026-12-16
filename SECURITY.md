# Security policy

## Supported versions

Confluence is pre-1.0. Security fixes land on `main` and are included in the next
release.

## Reporting a vulnerability

Please **do not** open a public issue for a suspected vulnerability.

Send a private report to the repository owner with:

- the affected route, component, or configuration;
- reproduction steps or a proof of concept;
- the impact you believe is possible;
- the version or commit you tested.

You can expect an acknowledgement within a few days. Please allow time for a fix
and a release before publishing details.

## Scope

In scope:

- authentication, session handling, and password storage;
- authorization between accounts (workflows, runs, uploads);
- server-side request forgery through remote image URLs;
- file upload handling and image decoding;
- cross-site scripting or request forgery in the app;
- leakage of provider keys or other server secrets.

Out of scope:

- issues that require filesystem or database access on the host;
- denial of service from a local operator running unbounded graphs;
- missing email verification, password reset, MFA, or SSO (documented gaps);
- findings from automated scanners without a demonstrated impact.

## Design summary

The controls that are implemented — scrypt password hashing, hashed database
sessions, origin checks, ownership scoping, sharp re-encoding, SSRF filtering,
response headers, and secret handling — are described in
[docs/security.md](docs/security.md). Deployment guidance lives in
[docs/deployment.md](docs/deployment.md).

## Safe harbour

Good-faith research that respects this policy, avoids privacy violations, and
does not degrade the service will not be pursued. Test only against your own
instance and data.
