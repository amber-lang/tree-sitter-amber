# Tree Sitter for Amber


- To install dependencies run `npm i`
- To generate the project run `npm run generate`
- To parse file with generated grammar run `npm run parse file.ab`
- To run the corpus tests in `test/corpus` run `npm test`

Highlight queries live in `queries/highlights.scm`.

## Keeping in sync with Amber

The grammar follows the parser on Amber's `staging` branch (`src/modules/**`).
To check for drift, parse every `.ab` file of an Amber checkout (intentionally invalid test fixtures are skipped). The script is written in Amber and fails on any `ERROR` node:

```sh
amber run scripts/check-amber-syntax.ab ../amber
```

CI runs this against `staging` on every push and pull request, and weekly, together with the corpus tests, query validation and a check that `src/` was regenerated from `grammar.js`.
