// Proposed revision of tree-sitter-amber/grammar.js, aligned with amber `staging`
// (src/modules/**, grammar.ebnf). Precedence mirrors src/modules/expression/expr.rs.

const PREC = {
    ternary: 1,
    range: 2,
    or: 3,
    and: 4,
    equality: 5,
    relation: 6,
    additive: 7,
    multiplicative: 8,
    type: 9,
    unary: 10,
    postfix: 11,
    call: 12,
};

const commaSep1 = (rule) => seq(rule, repeat(seq(",", rule)), optional(","));
const commaSep = (rule) => optional(commaSep1(rule));

// Compiler flags (`#[allow_dead_code]`) can precede any statement and belong to its node
const flagged = ($, ...rule) => seq(repeat($.preprocessor_directive), ...rule);

const STATEMENT_BUILTINS = ["cd", "clear", "cp", "disown", "echo", "exit", "lock", "mv", "rm", "sleep", "touch", "await"];
const EXPRESSION_BUILTINS = ["lines", "ls", "pid", "pwd", "shellname", "shellversion"];

module.exports = grammar({
    name: "amber",

    word: $ => $.variable,

    extras: $ => [$.doc_comment, $.comment, /\s/],

    conflicts: $ => [
        // `[a, b]` is either an array literal or the target of a destructuring assignment
        [$._expression, $.variable_set_destruct],
        // `a[0] = x` (indexed assignment) vs the expression `a[0]`
        [$._expression, $.variable_assignment],
    ],

    rules: {
        source_file: $ => seq(optional($.shebang), repeat($._global_statement)),

        _global_statement: $ => choice(
            $.import_statement,
            $.function_definition,
            $.main_block,
            $.test_block,
            $._statement,
            ";",
        ),

        _statement: $ => prec.left(seq(choice(
            $.function_control_flow,
            $.if_cond,
            $.if_chain,
            $.loop_infinite,
            $.for_loop,
            $.while_loop,
            $.loop_control_flow,
            $.variable_init,
            $.variable_init_destruct,
            $.variable_assignment,
            $.variable_set_destruct,
            $.shorthand_assignment,
            $.builtin_stmt,
            $.command_modifier_block,
            $.expression_statement,
        ), optional(";"))),

        // Failure handlers are statement-level since amber#1212
        expression_statement: $ => flagged($, $._expression, optional(field("handler", $.handler))),

        _brace_block: $ => seq("{", repeat(choice($._statement, ";")), "}"),
        block: $ => choice(
            $._brace_block,
            seq(":", $._statement),
        ),

        main_block: $ => flagged($,
            "main",
            optional(seq("(", field("args", $.variable), ")")),
            field("body", $.block),
        ),

        test_block: $ => flagged($,
            "test",
            optional(field("name", $.string)),
            field("body", $.block),
        ),

        // ---------------------------------------------------------------- builtins

        builtin_stmt: $ => flagged($, prec.right(choice(
            seq(
                optional(field("modifier", $.command_modifier)),
                field("name", alias(choice(...STATEMENT_BUILTINS), $.builtin)),
                field("arguments", $.parameter_list),
                optional($.handler_propagation),
                optional(field("handler", $.handler)),
            ),
            // Deprecated paren-less forms: `echo x`, `cd x`, `exit`, `exit 1`, `mv a b`, `touch x`, `lock x`
            prec(-1, seq(
                optional(field("modifier", $.command_modifier)),
                field("name", alias(choice("cd", "echo", "touch", "lock"), $.builtin)),
                $._expression,
                optional($.handler_propagation),
                optional(field("handler", $.handler)),
            )),
            prec(-1, seq(
                optional(field("modifier", $.command_modifier)),
                field("name", alias("mv", $.builtin)),
                $._expression,
                optional(","),
                $._expression,
                optional($.handler_propagation),
                optional(field("handler", $.handler)),
            )),
            prec(-1, seq(field("name", alias("exit", $.builtin)), optional($._expression))),
        ))),

        builtin_expr: $ => prec.right(PREC.call, seq(
            optional(field("modifier", $.command_modifier)),
            field("name", alias(choice(...EXPRESSION_BUILTINS), $.builtin)),
            field("arguments", $.parameter_list),
            optional($.handler_propagation),
        )),

        nameof: $ => prec(PREC.call, seq(
            "nameof",
            choice(seq("(", $.variable, ")"), $.variable),
        )),

        // ---------------------------------------------------------------- functions

        reference: $ => "ref",
        function_parameter_list_item: $ => seq(
            optional($.reference),
            field("name", $.variable),
            optional(seq(":", field("type", $.type_name))),
            optional(seq("=", field("default", $._expression))),
        ),

        function_parameter_list: $ => seq("(", commaSep($.function_parameter_list_item), ")"),

        preprocessor_directive: $ => /#\[[^\]\s]+\]/,
        shebang: $ => /#!.*/,

        function_definition: $ => flagged($,
            optional("pub"),
            "fun",
            field("name", $.variable),
            field("parameters", $.function_parameter_list),
            optional(seq(":", field("return_type", $.type_name), optional(field("failable", "?")))),
            // Function bodies must be braced (see function/declaration/mod.rs: `token(meta, "{")`)
            field("body", alias($._brace_block, $.block)),
        ),

        function_control_flow: $ => flagged($, prec.right(choice(
            seq("return", $._expression, optional(field("handler", $.handler))),
            seq("fail", optional($._expression)),
        ))),

        // ---------------------------------------------------------------- imports

        import_item: $ => seq($.variable, optional(seq("as", $.variable))),
        import_statement: $ => flagged($,
            optional("pub"),
            "import",
            choice(
                seq("{", commaSep($.import_item), "}"),
                "*",
            ),
            "from",
            field("path", $.string),
        ),

        // ---------------------------------------------------------------- variables

        variable_init: $ => flagged($,
            optional("pub"),
            choice("const", "let"),
            field("name", $.variable),
            "=",
            field("value", $._expression),
            optional(field("handler", $.handler)),
        ),

        variable_init_destruct: $ => flagged($,
            optional("pub"),
            choice("const", "let"),
            "[", commaSep1($.variable), "]",
            "=",
            field("value", $._expression),
            optional(field("handler", $.handler)),
        ),

        variable_assignment: $ => flagged($,
            field("name", $.variable),
            optional($.subscript),
            "=",
            field("value", $._expression),
            optional(field("handler", $.handler)),
        ),

        variable_set_destruct: $ => flagged($,
            "[", commaSep1($.variable), "]",
            "=",
            field("value", $._expression),
            optional(field("handler", $.handler)),
        ),

        shorthand_assignment: $ => flagged($,
            field("name", $.variable),
            field("operator", choice("+=", "-=", "*=", "/=", "%=")),
            field("value", $._expression),
            optional(field("handler", $.handler)),
        ),

        // ---------------------------------------------------------------- control flow

        if_cond: $ => prec.right(flagged($,
            "if",
            field("condition", $._expression),
            field("consequence", $.block),
            optional(seq("else", field("alternative", $.block))),
        )),
        if_chain: $ => flagged($,
            "if", "{",
            repeat(seq($._expression, $.block)),
            optional(seq("else", $.block)),
            "}",
        ),

        loop_infinite: $ => flagged($, "loop", $.block),
        for_loop: $ => flagged($,
            "for",
            $.variable,
            optional(seq(",", $.variable)),
            "in",
            field("iterable", $._expression),
            $.block,
        ),
        while_loop: $ => flagged($, "while", field("condition", $._expression), $.block),
        loop_control_flow: $ => flagged($, choice("break", "continue")),

        // ---------------------------------------------------------------- types

        type_name_symbol: $ => choice("Text", "Num", "Int", "Bool", "Null"),
        _simple_type: $ => choice(
            $.type_name_symbol,
            seq("[", optional($.type_name_symbol), "]"),
        ),
        type_name: $ => prec.left(seq($._simple_type, repeat(seq("|", $._simple_type)))),

        // ---------------------------------------------------------------- expressions

        boolean: $ => choice("true", "false"),
        null: $ => "null",
        // Amber distinguishes `Int` (42) from `Num` (4.2, .5). The sign is a unary operator.
        integer: $ => /\d+/,
        number: $ => /\d*\.\d+/,
        status: $ => prec.right(seq("status", optional(seq(token.immediate("("), ")")))),

        array: $ => seq(
            "[",
            optional(choice(
                field("type", $.type_name_symbol),
                commaSep1($._expression),
            )),
            "]",
        ),

        parameter_list: $ => prec(1, seq("(", commaSep($._expression), ")")),

        function_call: $ => prec.right(PREC.call, seq(
            optional(field("modifier", $.command_modifier)),
            field("name", $.variable),
            field("arguments", alias($._call_arguments, $.parameter_list)),
            optional($.handler_propagation),
        )),
        _call_arguments: $ => seq(token.immediate("("), commaSep($._expression), ")"),

        subscript: $ => seq(token.immediate("["), $._expression, "]"),
        subscript_expression: $ => prec(PREC.postfix, seq($._expression, $.subscript)),

        parentheses: $ => seq("(", $._expression, ")"),

        if_ternary: $ => prec.right(PREC.ternary, seq(
            field("condition", $._expression),
            "then",
            field("consequence", $._expression),
            "else",
            field("alternative", $._expression),
        )),

        range: $ => prec.left(PREC.range, seq(
            field("start", $._expression),
            field("operator", choice("..", "..=")),
            field("end", $._expression),
        )),

        unop: $ => choice(
            prec(PREC.unary, seq(field("operator", "-"), $._expression)),
            prec(PREC.unary, seq(field("operator", "not"), $._expression)),
            prec(PREC.unary, seq(field("operator", "len"), $._expression)),
        ),

        binop: $ => {
            const table = [
                [PREC.multiplicative, choice("*", "/", "%")],
                [PREC.additive, choice("+", "-")],
                [PREC.relation, choice(">", "<", ">=", "<=")],
                [PREC.equality, choice("==", "!=")],
            ];
            return choice(...table.map(([p, op]) => prec.left(p, seq(
                field("left", $._expression),
                field("operator", op),
                field("right", $._expression),
            ))));
        },

        keyword_binop: $ => choice(
            prec.left(PREC.and, seq(field("left", $._expression), field("operator", "and"), field("right", $._expression))),
            prec.left(PREC.or, seq(field("left", $._expression), field("operator", "or"), field("right", $._expression))),
        ),

        // `as` / `is` take a type on the right-hand side, not an expression
        type_operation: $ => prec.left(PREC.type, seq(
            field("left", $._expression),
            field("operator", choice("as", "is")),
            field("type", $.type_name),
        )),

        variable: $ => /[A-Za-z_][A-Za-z0-9_]*/,

        // ---------------------------------------------------------------- text & commands

        string_content: $ => token.immediate(prec(2, /[^\\"{]+/)),
        string: $ => seq(
            '"',
            repeat(choice($.escape_sequence, $.interpolation, $.string_content)),
            '"',
        ),

        escape_sequence: $ => token.immediate(seq("\\", optional(/./))),
        interpolation: $ => seq("{", $._expression, "}"),

        handler_failed: $ => seq("failed", optional(seq("(", $.variable, ")")), $.block),
        handler_succeeded: $ => seq("succeeded", $.block),
        handler_exited: $ => seq("exited", optional(seq("(", $.variable, ")")), $.block),
        handler_propagation: $ => "?",
        handler: $ => choice($.handler_failed, $.handler_succeeded, $.handler_exited),

        command_content: $ => token.immediate(prec(2, /[^\\${-]+/)),
        command_option: $ => token.immediate(prec(1, seq(/-{1,2}/, optional(/[A-Za-z0-9-_]+/)))),
        command: $ => prec.right(seq(
            optional(field("modifier", $.command_modifier)),
            "$",
            repeat(choice(
                $.escape_sequence,
                $.command_option,
                $.interpolation,
                $.command_content,
            )),
            "$",
            optional($.handler_propagation),
        )),

        command_modifier: $ => repeat1(choice("silent", "suppress", "trust", "unsafe", "sudo")),

        // `{ ... }` alone is a scoped block; with modifiers it is `trust { ... }` etc.
        command_modifier_block: $ => flagged($, optional($.command_modifier), $.block),

        doc_comment: $ => token(prec(1, seq("///", /.*/))),
        comment: $ => token(seq("//", /.*/)),

        _expression: $ => choice(
            $.boolean,
            $.null,
            $.integer,
            $.number,
            $.status,
            $.array,
            $.string,
            $.command,
            $.function_call,
            $.builtin_expr,
            $.nameof,
            $.variable,
            $.parentheses,
            $.subscript_expression,
            $.unop,
            $.binop,
            $.keyword_binop,
            $.type_operation,
            $.range,
            $.if_ternary,
        ),
    },
});
