# Third-Party Notices

The Web interface uses OpenUI React components and the dependencies listed in `package.json` and `package-lock.json`.
Those packages retain their own licenses.

The skill library includes these third-party materials:

- `skills/skill-creator/` is an imported Codex skill. Its Apache 2.0 license is retained in `license.txt`.
- `skills/goal-skills/` is a local adaptation of [DOIT-Ben/goal-skills](https://github.com/DOIT-Ben/goal-skills). Its MIT license and author metadata are retained. The adaptation narrows routing to agent goal prompts and revises instructions, references, examples, and evaluation criteria.
- `skills/github-code-cleanliness/` adapts [unclebob/ub-mode](https://github.com/unclebob/ub-mode). Its source attribution, Robert C. Martin copyright, and MIT license are retained in that directory.
- `skills/rederive/` imports the skill definition and analysis scripts from [EricJujianZou/rederive](https://github.com/EricJujianZou/rederive/tree/f8f4629de73a04ba23f40fe4659b629364fa47e9/skills/rederive) without changes. Eric Zou's copyright and MIT license are retained in `skills/rederive/LICENSE`.

`doc-ci` refers to ASD-STE100 Issue 9 and includes an original checker and a local dictionary builder.
The official standard and the extracted full dictionary are not included in the public repository.
Obtain the standard from [the official ASD site](https://asd-ste100.org/) and use the local setup procedure.
ASD-STE100 is an ASD trademark. This project does not claim ASD endorsement or formal compliance certification.
