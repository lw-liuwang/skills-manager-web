# Skills Manager Web

Skills Manager Web keeps your AI agent skills in one local library.
The service operates in Windows Subsystem for Linux (WSL).
You can add skills, read their instructions, and make agent links from a browser.
The library files and source files are in different directories.

The interface text is in Chinese.
The service is for one user on one computer.
It has no user accounts or skill catalog.

## Start the service

The minimum Node.js version is 22.12.
For Git sources, also install Git.

From the repository directory, use these commands:

```sh
npm ci
npm start
```

`npm start` prepares the interface files before it starts the service.
Use <http://localhost:8765> in a browser on Windows or WSL.
The service uses `127.0.0.1` for local connections only.
To stop the service, use `Ctrl+C`.

To change the port or library directory, use these options:

```sh
npm start -- --port 8888
npm start -- --data-dir /path/to/skills-library
```

## Agent workspaces

The application finds these skill directories in your home directory:

| Agent | Skill directory |
| --- | --- |
| Codex | `~/.codex/skills` |
| Claude Code | `~/.claude/skills` |
| Shared directory | `~/.agents/skills` |
| Gemini CLI | `~/.gemini/skills` |
| Cursor | `~/.cursor/skills` |
| OpenCode | `~/.config/opencode/skills` |

The sidebar shows only workspaces that have a skill directory.
The sidebar also shows empty skill directories.
The skill directory can be on your computer without the agent software.

You can read agent skills without changes to their files.
The document view shows the Markdown text or its source.

## Add skills to the library

1. Select the option to add skills.
2. Select a local directory or an HTTPS Git repository.
3. Examine the list of skills.
4. Select the skills to add.
5. Start the import.

A local path can start with `~/`.
For a Git source, you can also use `owner/repo`.
Git sources use HTTPS and the default branch.
Do not put a user name or password in a Git address.

The service finds `SKILL.md` files at a maximum depth of 5 directories from the selected root.
It ignores `.git`, `node_modules`, and `.cache`.
The import makes a library copy of each selected skill.
Links to external files stop the import.
Internal links become copies of their target content.

If you add an agent skill, its source files stay in the agent directory.
The source directory can cause a name conflict when you make a library link.

## Make agent links

1. Select a skill in the library.
2. Find the target agent in the link list.
3. Set its switch to on.

The service makes a symbolic link from the agent directory to the library copy.
If the target path contains a different entry, the service stops the operation.
The service does not replace that entry.

The list initially shows only agents that have a skill directory.
To select a different agent, expand the list of other tools.
The first link operation makes the missing skill directory.

To remove a library link, set the agent switch to off.
The service removes only links to this library.
The skill files stay in their source directory.

## Source updates and skill removal

To get files from the source, select the source update control on the skill page.
A local source update makes a new copy from the source directory.
A Git source update gets the files from the default branch again.
An update does not change the agent links.

An update replaces the files in the library copy.
Before an update, make your changes in the source directory.
An update does not keep your changes to the library copy.

Before you remove a skill from the library, remove its agent links.
Also remove the skill from all groups.
Removal keeps the source files.

## Skill groups

A group contains a list of library skills in sequence.
It also contains group instructions and step notes.
One skill can be in more than one group.
Each skill has only one library copy.

1. Select the skill groups page.
2. Make a group.
3. Select its skills.
4. Use the up and down buttons to set the sequence.
5. Add the group instructions and step notes.

The group page shows the step sequence and instructions for all steps.
Use the copy button to put that text on the clipboard.
Give the text to an agent for the applicable task.

You can make or remove agent links for all skills in a group.
Before a group operation, the service examines all targets for name conflicts.
It makes only the missing links.
After an operation error, it tries to put changed links back in their initial condition.
This error recovery can also have a filesystem error.

Groups show the same agent links for a skill that they contain.
The selected skills can change without changes to agent links.
Removal of a group keeps its skills and agent links.

The library view can show one group or skills without a group.
Group import and export use JSON files with skill directory names, step sequence, and step notes.
Before a group import, add its skills to the target library.
Local skill IDs can be different in each library.
The same group names or missing skills stop the full import.

Each import must contain 1 to 100 groups.
The maximum request size is 65,536 bytes.

See the [example groups](skill-groups.example.json) for repository work and document checks.

## Skills in this repository

The [skill library](skills/README.md) contains 12 skills and their reference files.
These include `rederive`, `doc-ci`, and tools for code inspection and repository changes.
Each skill directory contains `SKILL.md` and its necessary scripts, reference files, and licenses.

To add these skills, select the local `skills/` directory from this repository.
Then select the skills to add.
Their source updates use the same local files.
Local imports and local source updates get all skill files from the selected directory.
Source URLs identify the repositories that supplied the skills.

Use the `git-*` skills with GitHub and GitLab.
`git-pr` prepares the text for pull requests and merge requests.
Then use `polish-pr` to examine the text again.

To examine code without network access, give `rederive` a local repository:

```text
$rederive /path/to/local/repo
```

Before you disconnect from the network, install the agent and the tools for the selected skill.
Bash, Git, and Python 3 are necessary for the `rederive` scripts.
Install the npm packages before you disconnect from the network.

The `doc-ci` skill examines English Markdown and plain text against ASD-STE100.
It uses script checks and an agent inspection of word meanings, grammar, and instructions.
Its check script operates without network access.
See [dictionary setup](skills/doc-ci/references/check-contract.md#local-dictionary-setup) for the local dictionary and source PDF.
Keep a backup copy of that dictionary for a move without network access.

## Data and limits

If you do not set `--data-dir`, the data directory is `~/.skills-manager-web`.

| Path | Content |
| --- | --- |
| `library.json` | Skill sources, metadata, groups, step sequence, and step notes |
| `skills/` | Library copies of skill files |
| `tmp/` | Temporary Git downloads and import files |

If you set `TMPDIR`, temporary files go into `$TMPDIR/skills-manager-web`.
For a backup copy, include the full data directory.
Before you move this directory, remove all agent links.
After the move, make the links again.

Each service instance must have a different data directory.
While the service is in operation, do not change `library.json` with a different program.
The stop procedure removes Git preview files.
If the service stops without this procedure, temporary files can stay in its temporary directory.
Before you remove these files, make sure that the service is off.

The parser reads `name` and `description` from `SKILL.md` frontmatter.
Fields can have quotation marks and more than one line of text.
The parser reads only a subset of YAML.
The Markdown view does not show HTML elements or images.
The source view keeps the full document text.

## Development and tests

The interface uses React and [OpenUI components](https://github.com/thesysdev/openui/tree/main/packages/react-components).
Vite makes the interface files.
The Node.js service uses only the standard library.

| Directory | Content |
| --- | --- |
| `frontend/` | Interface code and styles |
| `src/` | HTTP service and skill operations |
| `test/` | Integration tests and property tests |
| `dist/` | Interface files from Vite, not in Git |

Use these commands from the repository directory:

```sh
npm run build
npm run dev
npm run check
npm test
npm run test:skills
```

After an interface change, use `npm run build`.
Then use the reload control in your browser.
For automatic interface builds, use `npm run dev:ui` in a different terminal.

`npm test` prepares the interface files before the application tests.
The tests use different home and data directories.
They do not change your agent skills.
Set `TMPDIR` to select the test file location.
The tests include local imports, links, name conflicts, updates, groups, error recovery, and HTTP checks.

The automatic application tests do not include Git network downloads or browser controls.

`npm run test:skills` starts the Python tests for `doc-ci`.
These tests use a small test dictionary.
The full dictionary and a PDF parser are not necessary for these tests.

See the [performance results](docs/performance.md) and [application invariants](docs/invariants.md) for test results and known limits.
