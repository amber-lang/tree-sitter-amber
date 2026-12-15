; Comments

(comment) @comment
(doc_comment) @comment.documentation
(shebang) @keyword.directive
(preprocessor_directive) @attribute

; Literals

(string) @string
(escape_sequence) @string.escape
(command) @string.special
(command_option) @variable.parameter
(integer) @number
(number) @number.float
(boolean) @boolean
(null) @constant.builtin
(status) @variable.builtin

(interpolation
  "{" @punctuation.special
  "}" @punctuation.special)

(command
  "$" @punctuation.special)

; Types

(type_name_symbol) @type.builtin

; Variables & parameters

(variable) @variable

(function_parameter_list_item
  name: (variable) @variable.parameter)

(main_block
  args: (variable) @variable.parameter)

(handler_failed
  (variable) @variable.parameter)

(handler_exited
  (variable) @variable.parameter)

(import_item
  (variable) @variable)

; Functions

(function_definition
  name: (variable) @function)

(function_call
  name: (variable) @function.call)

(builtin) @function.builtin

(nameof
  "nameof" @function.builtin)

; Keywords

[
  "let"
  "const"
  "pub"
] @keyword

"fun" @keyword.function

[
  "return"
] @keyword.return

[
  "import"
  "from"
] @keyword.import

(import_item
  "as" @keyword.import)

[
  "if"
  "else"
  "then"
] @keyword.conditional

[
  "for"
  "in"
  "while"
  "loop"
  "break"
  "continue"
] @keyword.repeat

[
  "fail"
  "failed"
  "succeeded"
  "exited"
] @keyword.exception

(handler_propagation) @keyword.exception

[
  "main"
  "test"
] @keyword

(reference) @keyword.modifier

(command_modifier) @keyword.modifier

[
  "and"
  "or"
  "not"
  "is"
  "len"
] @keyword.operator

(type_operation
  "as" @keyword.operator)

; Operators

[
  "="
  "+="
  "-="
  "*="
  "/="
  "%="
  "+"
  "-"
  "*"
  "/"
  "%"
  "=="
  "!="
  "<"
  "<="
  ">"
  ">="
  ".."
  "..="
  "|"
] @operator

(function_definition
  "?" @operator)

; Punctuation

[
  "("
  ")"
  "["
  "]"
  "{"
  "}"
] @punctuation.bracket

[
  ","
  ":"
  ";"
] @punctuation.delimiter
