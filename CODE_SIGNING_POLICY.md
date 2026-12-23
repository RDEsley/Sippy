# Code signing policy

Sippy is not code-signed yet, so Windows SmartScreen may show a warning. Free certificates for open source ask for a more established community first; the project will apply for one as it grows. This page describes how signing will work.

Until then, every release has SHA-256 checksums and a [build provenance attestation](https://github.com/RDEsley/Sippy/attestations) that proves it was built by GitHub Actions from this repository.

## What will be signed

Only the Windows installers (`…_x64-setup.exe` and `…_x64_en-US.msi`) and the app executable inside them, built from this repository by the [Release workflow](.github/workflows/release.yml) on GitHub Actions. Nothing built on a personal computer is ever signed.

## Team roles

| Role                                     | Members                                                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Committers and reviewers                 | [Richard Oliveira (@RDEsley)](https://github.com/RDEsley) and collaborators with write access to this repository |
| Approvers (approve each signing request) | [Richard Oliveira (@RDEsley)](https://github.com/RDEsley)                                                        |

Every member uses multi-factor authentication on GitHub. Changes from outside contributors are reviewed before they are merged.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

Without an account, the only network request it makes on its own is the update check against this repository's GitHub releases, which can be done because the user installed an auto-updating app; no personal data, history or usage information is sent. Everything the app records (settings, drinks, pet progress) stays on the user's computer, unless the user creates an optional account to back it up (see the [privacy policy](https://rdesley.github.io/Sippy/privacy.html)). To comment on what the user is doing, the pet reads only the name of the app in front and a few keywords of its title, on the computer, and never stores or sends them. It never records keys or the screen.

## Reporting

If you think a signed file from this project is malicious or compromised, please open an issue at https://github.com/RDEsley/Sippy/issues.
