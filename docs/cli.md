# Morfical CLI

The `morfical` command brings Morfical into your project: it copies the component manifests you need, checks them,
generates the template part of your components (tokens, contracts, conformance tests) and makes sure generated code
is never edited by hand. Your project's AI tool (or you) writes the component logic in between.

You need **Node.js 20 or newer**. Your project can be in any stack: web, iOS or Android.

## Install

In a project with a `package.json`, add Morfical as a dev dependency, pinned to a release (see
[releases](https://github.com/oskarkalas/morfical/releases) for the latest):

```bash
npm i -D github:oskarkalas/morfical#v0.1.0
npx morfical help
```

Other options:

| Situation | Command |
|---|---|
| Try it without installing | `npx github:oskarkalas/morfical#v0.1.0 <command>` |
| Project without Node (Xcode, Gradle) | clone the repository once, then `node <checkout>/bin/morfical.mjs <command>` |
| Update to a newer release | change the tag (`npm i -D github:oskarkalas/morfical#vX.Y.Z`), then `npx morfical upgrade` |
| Latest development state (not pinned) | `npm i -D github:oskarkalas/morfical` |

Every command works on the **current folder** as the project. To work on another folder, put its path right after the
command (`npx morfical check ../my-app`).

## Quick start

From the root of your project:

```bash
npx morfical catalog button                     # 1. find components (● = already in your project)
npx morfical export --target react ACT-01       # 2. bring Button and its dependencies into morfical/
npx morfical check                              # 3. validate the local manifests
npx morfical generate --target react --into ui  # 4. tokens, contracts and tests into the ui/ package
```

5. Let your AI tool write the components listed as **missing**, following the manifests in `morfical/` and the
   generated contracts. The skill `morfical-react` (or `-swiftui`, `-compose`) guides it.
6. Stamp the reviewed files and check them:

```bash
npx morfical stamp --target react --model <model id> --via <skill or prompt>
npx morfical verify
```

7. Run the conformance tests the `generate` command printed. A component is done when they pass.

## What export puts in your project

```
your-project/
  morfical/                 manifests and everything they need (the project's own copy, source of truth)
    components/, behaviors/ component and behavior manifests
    origin/                 the adopted originals, for the guardrail check and upgrades (do not edit)
    seed.yaml               your brand: colors, type, shape, density, motion
    manifest.json           where each manifest came from, the targets, the generated packages
    README.md               rules for people and AI tools
  morfical.lock.json        written by stamp: which manifest each generated file came from, and which model wrote it
  AGENTS.md, CLAUDE.md      a short Morfical block pointing AI tools to morfical/ and the catalog
```

The block in `AGENTS.md` and `CLAUDE.md` sits between two HTML comment markers, `morfical:start` and `morfical:end`.
Export only ever rewrites that part. Use `--no-agents` to skip it.

## Commands

### catalog

```bash
npx morfical catalog [query] [--spec] [--json]
```

Lists what Morfical offers, grouped by category. For each item it shows the phase, the status (☑ = verified on all
targets), whether a manifest exists (`spec` = ready to export) and ● when your project already has it.

```bash
npx morfical catalog              # everything (323 items)
npx morfical catalog dialog       # search by ID, name, description or category
npx morfical catalog --spec       # only what can be exported today
```

### export

```bash
npx morfical export [ID…] [--target <t,…>] [--to <folder>] [--no-agents]
```

Copies the manifests of the given components **and all their dependencies** into `morfical/`, with the schemas,
platform profiles, token recipes and a default seed. Without IDs it copies everything. It **never overwrites** a file
that is already there, so you can run it again to add more components.

`--target` picks the platforms you generate for: `react`, `swiftui`, `compose`, `figma` (comma separated).

A catalog item without a manifest cannot be exported. The command says so; write it as your own manifest instead
(ID with a number from 90 to 99, see [component-spec.md](component-spec.md)).

### check

```bash
npx morfical check [--json]
```

Validates the local manifests: schema, file names, dependencies, cycles and generation order. It shows which manifests
you **adopted** unchanged, **modified** or wrote yourself (**own**), and the input hash of each component.

For a modified manifest it also checks the **guardrails** against the adopted original: entries marked
`change: fixed`, invariants, the scenarios that verify them, `mustNot` and accessibility may not be weakened. A
deliberate departure needs a `deviations` entry with a reason. Run `check` after every manifest change.

### generate

```bash
npx morfical generate --target <react|swiftui|compose> [--into <folder>] [--strict]
```

Runs `check`, derives tokens from your `seed.yaml` and writes the template part into the package folder: platform
tokens, a contract per component, conformance tests, runtime support and the test harness. The first run also writes
the package configuration (Vitest, Swift package, Gradle), which then belongs to you.

It reports each component as **current**, **stale** (its manifest, or the interface of a dependency, changed) or
**missing**, and prints the test command. `--into` is remembered, so later runs do not need it. `--strict` fails on stale
components.

### stamp

```bash
npx morfical stamp [--target <t>] [--reviewed ID…] [--model <id>] [--via <skill>]
```

Writes the input hash and the output hash into the header of every component file your AI tool wrote, and records
them in `morfical.lock.json` together with the model and the skill or prompt.

- New files start with the header `@morfical-generated <ID> <Name> <version> inputs:HASH`; `stamp` fills it in.
- After a manifest change, regenerate the stale files, review them, run the tests, then `stamp --reviewed <ID…>`.

### verify

```bash
npx morfical verify
```

Fails when generated code was edited by hand after stamping, a file is unstamped, missing from the lockfile or stale.
Run it in CI and in a pre-commit hook (see below).

### upgrade

```bash
npx morfical upgrade [ID…] [--apply] [--accept ID…]
```

Compares your manifests with the installed Morfical. Manifests you did not change are updated with `--apply`. For
manifests you changed it writes the new Morfical version to `morfical/upgrade/` as a **proposal**: merge it into your
copy, run `check`, then `--accept <ID…>`. Your changes are never overwritten.

### tokens

```bash
npx morfical tokens --seed <file> [--recipes <file>] [--specs <folder>] --out <folder>
```

Derives the full token set (light, dark, high contrast) from a seed and checks color contrast. `generate` does this
for you; use it on its own to try a brand.

```bash
npx morfical tokens --seed morfical/seed.yaml --recipes morfical/tokens/recipes.yaml --specs morfical/components --out build/tokens
```

### help and version

```bash
npx morfical help
npx morfical --version
```

Lists the commands; prints the installed version.

## Everyday tasks

**Add a component.** `catalog <query>`, then `export <ID>`, `check`, `generate`, let the AI tool write the missing files,
`stamp`, tests.

**Change a component.** Edit its manifest in `morfical/components/` first and bump its `version`. Then `check`,
`generate` (only the stale components need work), regenerate those files from the existing code and the manifest
diff, tests, `stamp --reviewed <ID>`, `verify`.

**Design your own component.** Write a manifest in `morfical/components/` with an ID numbered 90 to 99, following
[component-spec.md](component-spec.md). Then the same steps as above.

**Change the brand.** Edit `morfical/seed.yaml` and run `generate` again. Components follow, contrast is re-checked.

## In CI and in a pre-commit hook

```bash
npx morfical check && npx morfical verify
```

Both exit with code 1 on a problem. Add the conformance test command of your target after them. Put the generated
package folders under CODEOWNERS of whoever owns the design system.

## With an AI tool

Morfical works with any AI coding tool that can run commands. After `export`, the block in `AGENTS.md` and
`CLAUDE.md` tells the tool where the manifests are, that it must look in the catalog before writing a new component,
and that generated code is never edited by hand. For Claude Code, the Morfical plugin adds guide skills and a hook
that runs `check` after every manifest change; see the [guide](guide.md).
