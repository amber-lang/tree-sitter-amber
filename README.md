# Tree Sitter for Amber


- To install dependencies run `npm i`
- To generate the project run `npm run generate`
- To parse file with generated grammar run `npm run parse file.ab`
- To run the corpus tests in `test/corpus` run `npm test`

Highlight queries live in `queries/highlights.scm`.

## Keeping in sync with Amber

The grammar follows the parser on Amber's `staging` branch (`src/modules/**`).
A quick way to check for drift is to parse Amber's own sources and look for `ERROR` nodes:

```sh
find ../amber/src/std ../amber/src/tests/validity ../amber/src/tests/stdlib -name '*.ab' > /tmp/amber-files.txt
./node_modules/.bin/tree-sitter parse --quiet --stat --paths /tmp/amber-files.txt
```
