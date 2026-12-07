# Application invariants

## Scope and evidence

This audit covers the Node.js application and its HTTP interface.
It also records the UI rules that depend on the returned data.
Bundled skill scripts are separate tools. Their full behavior is outside this audit.

The available Git history has seven commits through `d313e55`.
There is no separate bug-fix commit.
The behavior tests are the available record of earlier failure cases.
Earlier private history and external issue records were not available.

`test/app.test.js` keeps the original integration tests.
`test/properties.test.js` adds generated inputs and complete small state spaces.
The tests use the real manager, files, links, and HTTP service.
Fault tests replace only filesystem operations.
The tests do not need a new package.

The proofs below apply to stated mathematical models.
The source code has not been checked by a proof assistant.
Generated tests alone are not a proof for all possible inputs.
An operating system failure, process exit, or external file change can violate the model assumptions.

## Invariant register

| Rule | Condition and evidence |
| --- | --- |
| Quoted nonempty metadata does not change when body fields change. | Generated quoted strings, two line endings, and optional BOMs. This is a supported frontmatter subset, not all YAML. |
| Skill discovery stops after five child levels. | Depths 1 through 7 are checked. A parent skill hides its children. |
| Discovery skips `.git`, `node_modules`, and `.cache`. | All three names are checked through discovery and document reads. |
| Discovery stops on ancestor link cycles. | A link to the discovery root is checked. Links to external skill roots remain valid. |
| Document access uses only discoverable paths. | Proof A and path, depth, link, and skipped-directory tests. Absolute paths and `.` or `..` path components are rejected. |
| A selected document does not depend on sibling documents. | File reads are counted for 1, 10, and 100 siblings. A sibling above the document size limit does not block the selected document. |
| Document edits are visible on the next read. | Two source edits are checked. No document cache is used. |
| An imported link cannot copy files from outside the source. | File, directory, chained-link, and common-prefix escape cases. Source files must stay unchanged during validation and copy. |
| Internal source links become separate copied content. | Four reference depths and later source edits are checked. |
| An import batch cannot create duplicate slugs. | The slug set includes existing and earlier selected skills. Duplicate positions 2 through 5 are checked for full rollback. |
| A mutation runs after earlier mutations settle. | Proof B and 24 generated import/discard schedules. A failed action must not block the queue. |
| Files and metadata recover when a metadata rename fails. | Install, update, removal, group create, group edit, group removal, and group import are checked. Recovery operations must succeed. |
| Only an owned link can be removed. Existing files are not overwritten. | Proof C, all 27 three-skill link states, and foreign file, directory, valid-link, and broken-link cases. |
| Repeated deployment or removal has no further effect. | Proof C and repeated operations in every three-skill state without foreign entries. |
| A group conflict changes no member. | All 27 three-skill states in both operation directions. |
| A failed group change restores earlier changes. | Proof D and each filesystem failure position. This requires successful recovery. See counterexample 1. |
| A source update keeps the skill ID, slug, and deployed link target. | Four source trees, repeated updates, and missing-source failures. |
| Group steps refer to library skills, without duplicates. | Validation at group create, edit, and import. Removal refuses referenced skills. This assumes valid loaded metadata. See counterexample 3. |
| Group names are unique after trimming and case folding. | Validation uses the stored name and lowercase form. Original integration tests cover name conflicts and invalid values. |
| Portable groups keep order and notes across local IDs. | All six orders of three skills. Duplicate and missing-skill imports leave metadata unchanged. The HTTP size limit still applies. |
| Legacy metadata without groups remains readable. | Both legacy and current formats, 12 edits each, and a new reader after each edit. |
| A snapshot has no group reference to an absent metadata skill. | Proof E and a controlled concurrent import during a snapshot. Filesystem contents are not a point-in-time snapshot. |
| HTTP requests need the local host and matching origin. | Original host test and generated invalid origin cases. The listener binds to `127.0.0.1`. |
| Mutation bodies are JSON objects at most 64 KB in size. | Invalid JSON, scalar, array, content-type, and size cases. |
| Git sources use HTTPS without credentials, query, or fragment. | Invalid URL families are checked before the clone boundary. Real Git network behavior is not tested. |
| Static responses stay within the built asset path rules. | Source, metadata, encoded traversal, nested asset, and unsupported extension cases. |
| Each page nonce matches its style policy. | Sixteen real responses are checked. Random nonce uniqueness is probabilistic, not an absolute guarantee. |
| UI preview replies belong to the active source request. | The source generation and mounted-state checks enforce this rule. Browser lifecycle schedules were not exhaustively tested. |
| The latest refresh always wins in the UI. | False. See counterexample 4. |

## Proof A: selected discovery

Let `F(r, d, A)` be full discovery from root `r` at depth `d`, with ancestor set `A`.
Let `S(r, p, d, A)` be discovery with one selected path `p`.
Assume a stable directory tree and successful filesystem reads.
Assume each path component is a real child name, without `.` or `..`.

Claim: `S` returns exactly the entries in `F` with path `p`.

Both procedures reject depth above 5, missing roots, and repeated canonical ancestors.
If the root has a skill file, `F` returns only that root.
`S` returns that root only when no path component remains.
If no component remains and the root is not a skill, `S` returns nothing.
Otherwise `F` visits each allowed child.
`S` visits only the child named by the next component.
All other children have a different first component and cannot contain the selected path.
Apply the same argument to the remaining components.
Depth is bounded, so this induction ends.

Selected discovery does no sibling enumeration or sibling document read.
Its filesystem work depends on path depth, rather than the number of skills.
Full discovery still reads the complete tree.

## Proof B: mutation order

Let `Q0` be a fulfilled promise.
For action `i`, the code sets `Ri = Qi.then(action_i)`.
It then sets `Q(i+1) = Ri.catch(() => {})`.

An action starts only after the earlier queue promise settles.
Its queue promise settles only after that action settles.
By induction, two queued actions cannot run at the same time.
The catch makes the next queue promise fulfilled after an action failure.
The caller still receives the original rejection from `Ri`.

This proves order inside one manager instance.
It does not provide a lock across processes.

## Proof C: deployment ownership and repeated actions

Represent one target by `E`, `O`, or `F`.
`E` means absent. `O` means an owned link. `F` means any foreign entry.
For a group, use a tuple of these states.

| Action | E | O | F |
| --- | --- | --- | --- |
| Deploy | O | O | Reject the complete group before changes |
| Remove | E | E | Reject the complete group before changes |

Assume no external target changes during the operation.
For successful filesystem calls, the implementation follows this table.
No transition changes `F`.
Applying deploy twice gives the same result as deploy once.
The same holds for removal.
These statements hold for each tuple component.
They therefore hold for a group of any finite size.
Induction over action sequences preserves foreign entries for any sequence length.

The real filesystem test checks all `3^3 = 27` tuples for both actions.
Single-skill tests also check each foreign entry type.
The proof excludes external target replacement between a check and an unlink.

## Proof D: recovery after a group failure

Let the original state be `s`.
Let `c1` through `ck` be the successful changes before a failure.
Only changed targets enter this list.
Pre-existing owned links do not enter the list during deployment.

Recovery applies the inverse changes in reverse order.
If each inverse succeeds, the resulting state is
`c1^-1(...ck^-1(ck(...c1(s))...)) = s`.
This also proves that recovery preserves earlier deployments.
The claim does not hold if an inverse operation fails.

## Proof E: metadata references in a snapshot

Assume a valid library revision `(L, G)`.
Every step in `G` refers to an ID in `L`.
Queued mutations create new arrays and objects; they do not edit the old revision.
`save` assigns the two array references without an intervening `await`.
JavaScript cannot run another promise continuation between those assignments.

A snapshot captures both references before its first `await`.
Its returned library uses `L`, and its groups use `G`.
The reference condition therefore holds even if a later mutation commits during file reads.
This proof does not make file reads atomic with metadata reads.

## Counterexamples and remaining limits

### 1. Recovery can also fail

Deploy a group with two absent targets.
Create the first link. Fail the second link creation.
Then fail the unlink that would remove the first link.
The operation rejects, but the first new link remains.
The executable counterexample checks this result.
Successful recovery is a condition of Proof D.

### 2. A valid export can exceed the import limit

Create seven groups with 10,000-character instructions.
Each create request is valid.
The combined export exceeds 64 KB.
Import into an empty library returns HTTP 413.
The executable counterexample checks both the rejection and unchanged target library.
Portable data can round trip only within the import size and group-count limits.

### 3. Loaded metadata is only partly checked

Write version-1 metadata with duplicate skill IDs and a group that refers to a missing ID.
Startup accepts the file.
Export then fails when it looks up the missing skill.
The executable counterexample checks this sequence.
Do not edit `library.json` while the service runs.
Unique UUID generation is also an assumption, not a proof of zero collision probability.

### 4. UI refresh responses can arrive out of order

Refresh A captures revision 0 and waits for filesystem reads.
A mutation commits revision 1.
Refresh B returns revision 1 first, and the UI stores it.
Refresh A then returns revision 0, and the UI stores the older result.
`refresh` has no request sequence check.
This is a source-based counterexample trace. It is not a browser test result.

### Other limits

Metadata rename gives one visible file replacement. It does not prove crash durability.
Staging and backup renames require compatible filesystems.
An external process can change files between validation and use.
A failure during cleanup can occur after a successful metadata commit.
The tests do not cover every failure combination, process crash, Git server, or browser event order.

Counterexample tests record current limits. Change them when the related behavior is fixed.
Do not treat their success as proof that the false claim now holds.

## Historical behavior coverage

| History area | Existing scenarios and added properties |
| --- | --- |
| Initial manager | Metadata parsing; nested agent browsing; selected import; persistence; owned links; target conflicts; source updates; batch rollback; source escapes; queued installs; preview disposal; separate staging; HTTP boundaries. Each area has generated or complete finite cases above. |
| OpenUI migration | Built assets, nonce policy, and asset boundaries. Generated HTTP and nonce cases extend the integration tests. Browser interaction is not formally verified. |
| Ordered groups | References, order, shared deployments, portable IDs, input validation, whole-group conflicts, and recovery. Added cases cover all three-skill states, all three-skill orders, metadata commit failures, and each link failure position. |
| Bundled skills and documentation | No application bug-fix commits were found. Bundled document-check tests remain separate. This audit does not replace them. |

Run `npm test` to build the UI and run both application test files.
Set `TMPDIR` to a temporary directory outside the repository when needed.
