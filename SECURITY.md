# Security Policy

## Supported versions

Only the latest commit on `main` is supported. The live site runs from `main`; older commits and forks do not receive security fixes.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Report it privately using either channel:

1. **GitHub private vulnerability reporting** — [open a private advisory](https://github.com/nafanpe/connect-mc/security/advisories/new).
2. **Email** — `nafan.official@gmail.com` with the subject `[ConnectMC Security]`.

Include as much of the following as you can:

- A clear description of the issue and its impact.
- Steps to reproduce, including the affected URL, endpoint, or component.
- A proof of concept, request/response, or screenshot.
- Whether the issue is already public or known to others.
- Your preferred name and link for credit, if you want to be credited.

## What to expect

- I aim to acknowledge reports within **72 hours**.
- I will confirm the impact, work on a fix, and keep you updated on the timeline.
- Please give me a reasonable window to fix the issue before disclosing it publicly.
- Good-faith reports will be credited in the release notes unless you prefer to stay anonymous.

## Scope

In scope:

- Authentication, authorization, session handling, and admin 2FA.
- Server listing, claiming, upload, and moderation flows.
- API rate limiting and abuse prevention.
- Analytics and privacy handling, including IP hashing.
- Exposure of secrets, personal data, or other users' information.

Out of scope:

- Missing security headers with no demonstrated impact.
- Spam or abusive server listings (report those through the site or Discord).
- Vulnerabilities in third-party services, dependencies, or infrastructure that are already reported upstream.
- Social engineering or physical attacks.

## Safe harbour

I will not pursue legal action for good-faith security research that:

- Stays within this repository and the live site.
- Does not access, modify, or exfiltrate other users' data.
- Does not disrupt the service or other users.
- Gives me a reasonable opportunity to fix the issue before public disclosure.

If you are unsure whether something is in scope, email me before testing.
