import { sampleContainsAB } from '../data/samples';
import type { LearningUnit } from './types';

export const UNIT_3: LearningUnit = {
  id: 'unit-3',
  number: 3,
  title: 'Regular Expressions & Regular Languages',
  subtitle: 'Syntax, Thompson construction, closure properties, pumping lemma',
  topics: [
    {
      id: 'u3-regex',
      title: 'Regular expressions',
      summary: 'Compact descriptions of regular languages built from symbols, union, concatenation and star.',
      intro: 'A regular expression is a formal way to describe a language. It is built from atomic symbols with three operations: union, concatenation, and Kleene star.',
      sections: [
        {
          heading: 'Definition',
          body: ['Regular expressions over an alphabet Σ are defined recursively. ∅, ε, and each a ∈ Σ are regular expressions. If R and S are regular expressions, then R ∪ S, RS, and R* are regular expressions. Parentheses group subexpressions.'],
          math: String.raw`R ::= \varnothing \mid \varepsilon \mid a \mid R \cup R \mid RR \mid R^*`,
        },
        {
          heading: 'Precedence and shorthand',
          body: ['Star binds tightest, then concatenation, then union. So ab* means a(b*) and not (ab)*. Writing R+ is shorthand for RR*, and R? is shorthand for R ∪ ε. An empty set ∅ matches nothing; ε matches the empty string.'],
          math: String.raw`(a \cup b)^* = \{\varepsilon, a, b, aa, ab, ba, bb, \dots\}, \qquad (ab)^* = \{\varepsilon, ab, abab, \dots\}`,
        },
      ],
      examples: [
        { title: 'Ends in 1', body: 'Over {0,1}: (0 ∪ 1)*1. Any binary prefix followed by a final 1.' },
        { title: 'Contains ab', body: 'Over {a,b}: (a ∪ b)*ab(a ∪ b)*. The substring ab can appear anywhere, with any prefix and suffix.' },
      ],
      practice: [
        { question: 'Write a regular expression for binary strings with an even number of 1s.', answer: 'One answer: (0 ∪ 10*1)*. It allows 0s and pairs of 1s with only 0s between them.' },
        { question: 'What is the language of ∅*?', answer: 'L(∅) = ∅, so L(∅*) = L(∅)⁰ = {ε}. The star always includes the empty string.' },
      ],
      lab: { label: 'Open the Regular Expression Lab', page: 'regex' },
      demo: { kind: 'regex', regex: '(a|b)*ab(a|b)*', defaultInput: 'aab', note: 'Strings containing ab. Try aab, ab, ba and a.' },
    },
    {
      id: 'u3-regex-nfa',
      title: 'Regex to automaton: Thompson construction',
      summary: 'Every regular expression becomes an ε-NFA with a small recursive construction.',
      intro: 'Thompson construction turns a regular expression into an ε-NFA. Each subexpression becomes a fragment with one entry and one exit state.',
      sections: [
        {
          heading: 'The fragments',
          body: ['A symbol a becomes a two-state fragment with an a edge. ε becomes an ε edge and ∅ becomes a fragment with no edge from entry to exit. Union adds a new entry and exit with ε edges to both branches. Concatenation links the exit of the first fragment to the entry of the second. Star adds a loop back to the entry and an ε jump past the fragment.'],
          math: String.raw`R^* : \quad \text{new } s \xrightarrow{\varepsilon} R.\text{start}, \quad R.\text{end} \xrightarrow{\varepsilon} R.\text{start}, \quad R.\text{end} \xrightarrow{\varepsilon} f, \quad s \xrightarrow{\varepsilon} f`,
        },
        {
          heading: 'Why it works',
          body: ['By induction on the expression structure, the fragment accepts exactly the language of its subexpression. The resulting machine has at most two new states per operator and only reads one symbol per transition. The ε-edges are then removed by conversion or by subset construction.'],
        },
      ],
      examples: [
        { title: 'From expression to machine', body: 'For (a|b)*ab, the lab creates a 2-state fragment for a, a 2-state fragment for b, joins them with union, wraps the union in a star, and concatenates a and b fragments.' },
      ],
      practice: [
        { question: 'How many states does Thompson construction use for a single symbol a?', answer: 'Two states, a start state and an exit state, connected by an a transition.' },
        { question: 'Why are ε-transitions useful in this construction?', answer: 'They join fragments without consuming input, so union, star and concatenation can reuse fragments without changing their internal transitions.' },
      ],
      lab: { label: 'Convert a regex to an ε-NFA', page: 'conversions' },
    },
    {
      id: 'u3-regular-closure',
      title: 'Closure properties and conversions',
      summary: 'Regular languages are closed under union, concatenation, star, complement, intersection and reversal.',
      intro: 'A language class is closed under an operation when applying the operation to languages in the class always produces a language in the same class. Regular languages are closed under all the regular operations and several more.',
      sections: [
        {
          heading: 'Closure results',
          body: ['Union, concatenation and star follow directly from regular expressions or from ε-NFAs. Complement requires a complete DFA: swap accepting and non-accepting states. Intersection uses the product construction, or De Morgan with complement and union. Reversal reverses all edges and swaps initial and accepting roles in an NFA.'],
          math: String.raw`\overline{L \cup M} = \bar{L} \cap \bar{M}, \qquad L \cap M = \overline{\bar{L} \cup \bar{M}}`,
        },
        {
          heading: 'The conversion chain',
          body: ['All four models describe the same class. A DFA is an NFA, an NFA is an ε-NFA, Thompson builds an ε-NFA from a regex, and subset construction builds a DFA from an NFA or ε-NFA. Minimization then gives the smallest complete DFA for the language.'],
        },
      ],
      examples: [
        { title: 'Complement of "ends in 1"', body: 'A complete DFA for strings ending in 1 has accepting state q1. Swapping accepting marks accepts all strings that do not end in 1, that is, strings ending in 0 plus the empty string.' },
        { title: 'Intersection by product', body: 'To accept strings with an even number of 1s that end in 1, run the parity DFA and the ends-in-1 DFA in parallel. The product state is a pair, and it accepts when both components accept.' },
      ],
      practice: [
        { question: 'Why must a DFA be complete before you complement it?', answer: 'A missing transition would become acceptance in the complement only if it had an explicit rejecting sink. Completing the DFA first makes every input end in some state, and swapping accepting states then gives exactly the complement.' },
      ],
      lab: { label: 'Run NFA → DFA and minimization', page: 'conversions' },
      demo: { kind: 'machine', machineType: 'nfa', machine: sampleContainsAB(), defaultInput: 'aab', note: 'An NFA for “contains ab”. Convert it to a DFA in Conversion Lab and compare the accepted strings.' },
    },
    {
      id: 'u3-pumping',
      title: 'The pumping lemma for regular languages',
      summary: 'A necessary condition for regularity, used to prove that a language is not regular.',
      intro: 'The pumping lemma formalises the idea that a finite automaton has finite memory. If a regular language contains very long strings, some substring can be repeated without leaving the language.',
      sections: [
        {
          heading: 'Statement',
          body: ['Let L be a regular language. There is a pumping length p such that every string w ∈ L with |w| ≥ p can be split as w = xyz where |xy| ≤ p, |y| ≥ 1, and x yⁱ z ∈ L for every i ≥ 0.'],
          math: String.raw`\forall w \in L,\ |w| \ge p:\ \exists x,y,z,\ w = xyz,\ |xy| \le p,\ |y| \ge 1,\ \forall i \ge 0:\ xy^i z \in L`,
        },
        {
          heading: 'How to use it',
          body: ['Proof by contradiction. Assume L is regular, take its pumping length p, and choose a carefully selected string w ∈ L with |w| ≥ p. Show that for every allowed split, some pumped string x yⁱ z is not in L. Then L cannot be regular.'],
          bullets: [
            'The adversary chooses p, so w must work for every p.',
            'y lies inside the first p symbols and is non-empty.',
            'Pick i = 0 or i = 2 for the contradiction.',
          ],
        },
      ],
      examples: [
        { title: 'aⁿbⁿ is not regular', body: 'Take w = aᵖbᵖ. Since |xy| ≤ p, y consists only of a\'s, say y = aᵏ with k ≥ 1. Then x y⁰ z = aᵖ⁻ᵏbᵖ, which has fewer a\'s than b\'s and is not in L. Contradiction.' },
      ],
      practice: [
        { question: 'Use the pumping lemma idea to show that {0ⁿ1ⁿ} is not regular.', answer: 'Assume pumping length p and take w = 0ᵖ1ᵖ. The pumped part y lies in the leading 0s. Removing it gives 0ᵖ⁻ᵏ1ᵖ with k ≥ 1, which has unequal counts and is outside the language.' },
        { question: 'Does the pumping lemma prove that a language is regular?', answer: 'No. It is only a necessary condition. Some non-regular languages satisfy the pumping lemma, so failing it proves non-regularity, but satisfying it proves nothing.' },
      ],
      lab: { label: 'Read the full Pumping Lemma guide', page: 'learn' },
    },
  ],
};

export const UNIT_4: LearningUnit = {
  id: 'unit-4',
  number: 4,
  title: 'Context-Free Grammars',
  subtitle: 'Grammars, derivations, parse trees, ambiguity, normal forms and pumping',
  topics: [
    {
      id: 'u4-cfg',
      title: 'Context-free grammars',
      summary: 'Recursive rewrite rules that generate context-free languages.',
      intro: 'A context-free grammar describes a language with substitution rules. Every rule replaces one variable by a string of variables and terminals, without looking at its neighbours.',
      sections: [
        {
          heading: 'Formal definition',
          body: ['A CFG is a 4-tuple G = (V, Σ, R, S). V is a finite set of variables, Σ is a finite set of terminals (V and Σ are disjoint), R is a finite set of rules A → α where A ∈ V and α ∈ (V ∪ Σ)*, and S ∈ V is the start variable.'],
          math: String.raw`G = (V, \Sigma, R, S), \qquad A \to \alpha,\quad A \in V,\ \alpha \in (V \cup \Sigma)^*`,
        },
        {
          heading: 'Derivations and language',
          body: ['One step replaces any variable in a current sentential form using a rule. A derivation writes S ⇒* w where w consists only of terminals. The language L(G) is the set of all terminal strings derivable from S. The empty string is written ε and comes from a rule A → ε.'],
          math: String.raw`L(G) = \{\, w \in \Sigma^* \mid S \Rightarrow^* w \,\}`,
        },
      ],
      examples: [
        { title: 'aⁿbⁿ', body: 'S → aSb | ε. Each step wraps one a and one b around the centre. S ⇒ aSb ⇒ aaSbb ⇒ aabb.' },
        { title: 'Palindromes over {a,b}', body: 'S → aSa | bSb | a | b | ε. Build the palindrome from the centre outwards.' },
      ],
      practice: [
        { question: 'Give a CFG for balanced parentheses.', answer: 'S → (S)S | ε. The first rule makes one matched pair followed by another balanced string, which gives every well-formed parenthesis string.' },
        { question: 'Why is the grammar called context-free?', answer: 'Because a rule A → α can replace A wherever it appears, with no condition on the surrounding symbols.' },
      ],
      lab: { label: 'Open the Grammar Lab', page: 'grammar' },
      demo: { kind: 'grammar', variables: ['S'], terminals: ['a', 'b'], start: 'S', rules: ['S -> aSb', 'S -> ε'], defaultTarget: 'aabb', note: 'Classic aⁿbⁿ grammar. Try aabb, aaabbb and ab.' },
    },
    {
      id: 'u4-derivations',
      title: 'Derivations and parse trees',
      summary: 'Leftmost and rightmost derivations, and the tree structure behind them.',
      intro: 'A derivation shows the order in which rules are applied. A parse tree shows the same derivation as a tree, where the yield is the derived string.',
      sections: [
        {
          heading: 'Leftmost and rightmost',
          body: ['In a leftmost derivation, always replace the leftmost variable in the current form. In a rightmost derivation, replace the rightmost variable. For any parse tree, there is exactly one leftmost and exactly one rightmost derivation.'],
        },
        {
          heading: 'Parse trees',
          body: ['The root is the start variable. Each internal node is a variable and its children are the right side of the rule used at that node, in order. The leaves, read left to right and ignoring ε, form the derived string. A parse tree exists exactly when the string is in the language.'],
        },
      ],
      examples: [
        { title: 'One tree, two orders', body: 'For S → aSb | ε on aabb, leftmost and rightmost orders are the same because there is only one variable at each step. With G → G+G | a, the string a+a+a has two leftmost derivations.' },
      ],
      practice: [
        { question: 'Does every string in L(G) have a leftmost derivation?', answer: 'Yes. Take any parse tree for the string and expand the leftmost unexpanded variable at each step. That produces a leftmost derivation of the same string.' },
      ],
      lab: { label: 'Build parse trees in the Grammar Lab', page: 'grammar' },
    },
    {
      id: 'u4-ambiguity',
      title: 'Ambiguity',
      summary: 'A grammar is ambiguous when one string has two different parse trees.',
      intro: 'Ambiguity is a property of the grammar, not of the language. The same language may have an ambiguous grammar and an unambiguous grammar.',
      sections: [
        {
          heading: 'Definition',
          body: ['A CFG is ambiguous if some string in L(G) has more than one parse tree. Equivalently, some string has two distinct leftmost derivations. An inherently ambiguous context-free language has no unambiguous grammar at all.'],
          math: String.raw`\exists w \in L(G)\ \text{with two different parse trees} \iff G \text{ is ambiguous}`,
        },
        {
          heading: 'Removing ambiguity',
          body: ['Ambiguity in expressions is usually removed by levels: an expression is a sum of terms, a term is a product of factors, and a factor is an atom. This forces precedence and associativity into the grammar structure.'],
        },
      ],
      examples: [
        { title: 'Classic ambiguous grammar', body: 'E → E+E | E*E | (E) | a. The string a+a*a has two parse trees: one groups (a+a)*a and the other a+(a*a).' },
        { title: 'Unambiguous version', body: 'E → E+T | T, T → T*F | F, F → (E) | a. Each string now has exactly one parse tree and multiplication binds tighter than addition.' },
      ],
      practice: [
        { question: 'Is the grammar S → aSb | ε ambiguous?', answer: 'No. For each string aⁿbⁿ there is only one rule sequence: apply S → aSb n times and then S → ε. So the parse tree is unique.' },
      ],
      lab: { label: 'Test ambiguity with real derivations', page: 'grammar' },
      demo: { kind: 'grammar', variables: ['E'], terminals: ['a', '+', '*', '(', ')'], start: 'E', rules: ['E -> E+E', 'E -> E*E', 'E -> (E)', 'E -> a'], defaultTarget: 'a+a*a', ambiguous: true, note: 'Ambiguous arithmetic grammar. Try a+a*a and a+a+a to see multiple derivations.' },
    },
    {
      id: 'u4-cnf',
      title: 'Simplification and Chomsky Normal Form',
      summary: 'Remove useless symbols, ε-rules and unit rules, then binarize every rule.',
      intro: 'Normal forms restrict the shape of grammar rules without changing the language. Chomsky Normal Form is used by parsing algorithms such as CYK.',
      sections: [
        {
          heading: 'Simplification steps',
          body: ['Remove useless symbols: a variable is useful only if it can derive a terminal string and is reachable from the start. Eliminate ε-productions by adding variants of rules with nullable symbols omitted, keeping S → ε only when needed. Eliminate unit rules A → B by copying B\'s non-unit rules into A.'],
        },
        {
          heading: 'Chomsky Normal Form',
          body: ['Every rule has the form A → BC (two variables) or A → a (one terminal), with the possible exception S → ε when ε is in the language. Convert long right sides by replacing terminals with new variables and splitting A → X₁X₂…Xₙ into a chain of binary rules. Add a new start symbol if S appears on a right side or is nullable.'],
          math: String.raw`A \to BC \quad (B,C \in V), \qquad A \to a \quad (a \in \Sigma), \qquad S \to \varepsilon\ \text{(optional)}`,
        },
      ],
      examples: [
        { title: 'Binarizing a rule', body: 'S → aSb becomes S → T_a B₁, B₁ → S B₂, B₂ → T_b after ε-elimination and terminal replacement. Every right side now has two variables.' },
      ],
      practice: [
        { question: 'Why does CNF have at most two symbols on each right side?', answer: 'The binary rules A → BC match the CYK parsing recurrence, which splits a substring into two parts. Longer rules are split with helper variables.' },
      ],
      lab: { label: 'Convert a grammar to CNF step by step', page: 'grammar' },
      demo: { kind: 'grammar', variables: ['S', 'A', 'U'], terminals: ['a', 'b', 'c'], start: 'S', rules: ['S -> aSb', 'S -> A', 'A -> bc', 'A -> ε', 'U -> c'], defaultTarget: 'abc', note: 'Unsimplified grammar with ε, unit rule and an unused variable. Run CNF conversion.' },
    },
    {
      id: 'u4-pumping',
      title: 'The pumping lemma for context-free languages',
      summary: 'Long context-free strings have two pumpable pieces that can be repeated together.',
      intro: 'The context-free pumping lemma says that any sufficiently long string in a context-free language has two substrings that can be repeated together while staying in the language.',
      sections: [
        {
          heading: 'Statement',
          body: ['If L is context-free there is a pumping length p such that every w ∈ L with |w| ≥ p can be written w = uvxyz with |vxy| ≤ p, |vy| ≥ 1, and u vⁱ x yⁱ z ∈ L for every i ≥ 0.'],
          math: String.raw`w = uvxyz,\quad |vxy| \le p,\quad |vy| \ge 1,\quad \forall i \ge 0:\ uv^i x y^i z \in L`,
        },
        {
          heading: 'Typical use',
          body: ['Show that {aⁿbⁿcⁿ | n ≥ 0} is not context-free. Take w = aᵖbᵖcᵖ. The short window vxy cannot cover all three blocks, so pumping changes the count of at most two letters and breaks equal counts.'],
        },
      ],
      examples: [
        { title: 'Why the window matters', body: 'Because |vxy| ≤ p and p is smaller than each block in aᵖbᵖcᵖ, vxy cannot touch a, b and c at once. At least one letter block is untouched, while pumping adds symbols to another block.' },
      ],
      practice: [
        { question: 'Why is {ww | w ∈ {a,b}*} not context-free?', answer: 'Take a suitable long string aᵖbᵖaᵖbᵖ. Pumping v and y cannot keep the two halves equal for all i, so the pumped string falls outside the language.' },
      ],
    },
  ],
};
