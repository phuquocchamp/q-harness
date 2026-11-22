# STE writing rules (our summary)

This is a short paraphrase in our own words, with software examples. It is not the specification. For the exact rules, get ASD-STE100 free from asd-ste100.org.

## Words

- Use simple, common words, and give each word one meaning. Do not use one word for two things, or two words for one thing.
- Technical names are allowed: product names, APIs, CLI commands, identifiers, protocols. Keep them as they are. Put code in backticks.
- Technical verbs with a fixed meaning in the domain are allowed: "deploy", "commit", "merge", "build", "push".
- Noun clusters: 3 words or fewer. Split a longer cluster with "of" or "for", or explain it in a second sentence. "user session token refresh logic" becomes "the logic that refreshes the session token".

## Sentences

- Keep sentences short and about one topic.
- Do not leave out "the", "a", or "this". Write "Open the file", not "Open file".
- Use a colon to start a list. Do not use semicolons; write two sentences.
- Count each word, number, and code item as one word.

## Procedures (text that tells the reader what to do)

- 20 words or fewer in each sentence.
- Use the command form: "Run the tests."
- One instruction in each sentence. Two are fine only when the reader does them at the same time.
- Put the condition first: "If the build fails, read the log."

## Descriptions (text that tells how something is or works)

- 25 words or fewer in each sentence.
- 6 sentences or fewer in each paragraph, one topic in each paragraph.
- Put the key information first.

## Verb forms

| Form | Example | Use it? |
|---|---|---|
| Command | Restart the worker. | Yes |
| Simple present | The worker restarts. | Yes |
| Simple past | The worker restarted. | Yes |
| Simple future | The worker will restart. | Yes |
| Infinitive | Send a signal to restart the worker. | Yes |
| Past participle as adjective | the stopped worker | Yes |
| -ing form | The worker is restarting. | No |
| "has" form | The worker has restarted. | No |
| Passive in a procedure | The worker must be restarted. | No |

Use the -ing form only inside a technical name ("logging level", "load balancing").
In descriptions, use the passive only when the actor is unknown or not important.

## Safety instructions

- **WARNING**: a risk you cannot undo, such as data loss, a security exposure, or a production outage.
- **CAUTION**: a risk of damage you can recover from.
- Pattern: `WARNING: <command>. <risk>.`
  Example: "WARNING: Do not run `terraform destroy` in the prod workspace. It deletes all resources."

## Writing practice

- Use the same word for the same thing in the full text.
- Put complex content in a vertical list.
- Do not rewrite quoted errors or log lines. Quote them exactly.
