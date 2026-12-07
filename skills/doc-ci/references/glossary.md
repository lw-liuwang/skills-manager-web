# Task Glossary

Use a project glossary when technical terms or names change the check.
Keep each definition specific to the project.
A glossary record does not prove that every occurrence has the correct part of speech or meaning.

```json
{
  "terms": [
    {
      "term": "pull request",
      "kind": "technical_noun",
      "category": "1.5 category 19: computer science",
      "definition": "A repository proposal to merge changes into a target branch."
    },
    {
      "term": "GitHub Actions",
      "kind": "proper_noun",
      "definition": "The named GitHub workflow service."
    }
  ]
}
```

Supported kinds are `technical_noun`, `technical_verb`, `proper_noun`, and `title`.
For a technical noun or verb, give the applicable standard category.
The agent must examine that category and actual use.
Use a technical verb only when an approved ordinary verb cannot give the correct action.

The script removes recognized terms from unknown-word candidates.
It treats proper names and titles as single word-count items.
It keeps the component-word count for technical nouns and verbs.
Do not add a sentence as a name or title to bypass a length limit.

Keep task glossary changes outside the checked source during a read-only task.
If the glossary changes after analysis, repeat the scan and review handoff.
