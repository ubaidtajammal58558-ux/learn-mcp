# Bad tool vs good tool

| | Bad: `data` | Good: `create_note` |
| --- | --- | --- |
| Name | Vague | Says what it does |
| Description | None | Says when to use it |
| Input | `x`, any string | `title` and `body` with length limits |
| Output | Plain text | Structured note and a short summary |
| Hints | None | Not read-only, not destructive |

The model picks tools from their names, descriptions and schemas, so `create_note` is much more likely to be called correctly.