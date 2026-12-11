# Contributing to Morfical

Thanks for your interest. Morfical is an early-stage project, so please read this page before opening
a pull request.

## Project status

- Version `0.x`. All MVP specs are in `draft` state and may change in breaking ways without notice.
- Specs, `docs/`, `CHANGELOG.md` and commit messages are in English.
  Issues and pull requests should be in **English** (Czech is fine too).
- The reference implementations (`packages/react`, `packages/swiftui`, `packages/compose`) exist to prove
  that the context is sufficient. They are not published as libraries.

## What helps most

- **Bug reports** in specs, tokens, the validator or the generator, ideally with a minimal reproduction.
- **Spec review:** ambiguities, missing states, accessibility gaps, scenarios that cannot be translated
  to a platform.
- **New platform profiles** (`core/platforms/`) and scenario translations for platforms beyond web, iOS
  and Android.
- **Documentation fixes** in `docs/`: unclear passages, outdated facts, missing examples.

For new components or larger changes, **open an issue first** so we can agree on the scope. The catalog
and its order are in [`CATALOG.md`](CATALOG.md): a spec can only be written once all its dependencies have one.

## How to make a change

1. Read [`docs/component-spec.md`](docs/component-spec.md) and the sample spec
   `core/components/ACT-01.button.yaml` before writing a spec.
2. Specs contain no concrete numbers or colors, only token references (`"{…}"`) and the keywords
   `fill`, `hug`, `none`. Platform differences belong in profiles, not in scenarios.
3. Never hand-edit generated output (`build/`, `generated/` folders). Change the spec, the seed or the templates
   and regenerate.
4. Every change updates the relevant document in `docs/` and adds an entry to `CHANGELOG.md`
   under `[Unreleased]`.
5. Run the checks before committing:

   ```bash
   npm run check          # validation, tokens, generation
   npm run test:react     # if you touched components or the React harness
   ```

   iOS (`npm run test:swift`) and Android (`npm run test:compose`) tests need Xcode or the Android SDK.
   If you cannot run them, say so in the pull request.

## Developer Certificate of Origin (DCO)

Morfical uses the [Developer Certificate of Origin](https://developercertificate.org/) instead of a CLA.
By signing off a commit you certify that you wrote the change or otherwise have the right to submit it
under the project's license (Apache 2.0).

Every commit must contain a `Signed-off-by` line with your real name and email:

```
Signed-off-by: Jane Doe <jane@example.com>
```

Git adds it for you with `-s`:

```bash
git commit -s -m "Your message"
```

To sign off commits you already made on your branch:

```bash
git rebase --signoff main
```

Pull requests with unsigned commits cannot be merged.

## License

By contributing you agree that your contributions are licensed under the [Apache License 2.0](LICENSE).
The Morfical name and logo are not part of that license, see [`NOTICE`](NOTICE).
