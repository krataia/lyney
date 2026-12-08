# Security Policy

## Supported versions

| Version | Supported          |
| ------- | ------------------ |
| 2.x     | :white_check_mark: |
| < 2.0   | :x:                |

Only the current 2.x line receives fixes. Older versions are not
backported — upgrade to the latest 2.x release.

## Reporting a vulnerability

**Do not open a public issue for a security problem.**

Report it privately through GitHub's private vulnerability reporting
on this repository (Security tab → "Report a vulnerability"). The
maintainer will acknowledge the report on a best-effort basis
(aiming for within 7 days) and will coordinate a fix and a release
before any public disclosure.

There is no dedicated security email address for this project. If
private vulnerability reporting is unavailable to you, open a
minimal issue that describes the *class* of problem without a
working exploit, and the maintainer will move the discussion to a
private channel.

## Scope

lyney has zero runtime dependencies and no network, filesystem or
process access. The realistic attack surface is the code that runs
when a promise rejects or a function throws: error normalization
and context attachment must never execute caller-controlled code
beyond the values the caller passed in.
