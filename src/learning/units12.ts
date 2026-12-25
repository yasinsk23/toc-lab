import { sampleContainsAB, sampleEndsWith1, sampleEnfaEndsWithA } from '../data/samples';
import type { LearningUnit } from './types';

export const UNIT_1: LearningUnit = {
  id: 'unit-1',
  number: 1,
  title: 'Introduction',
  subtitle: 'Alphabets, strings, languages and operations',
  topics: [
    {
      id: 'u1-alphabets',
      title: 'Alphabets and strings',
      summary: 'The building blocks of formal languages: symbols, words, length and concatenation.',
      intro: 'Theory of computation describes problems as sets of strings. Before building a machine, we must say exactly which symbols and strings are allowed.',
      sections: [
        {
          heading: 'Alphabet, string, length',
          body: ['An alphabet Σ is a finite, non-empty set of symbols. A string (or word) over Σ is a finite sequence of symbols from Σ. The empty string, written ε, has length 0.'],
          math: String.raw`\Sigma = \{0,1\}, \quad w = 1011, \quad |w| = 4, \quad |\varepsilon| = 0`,
        },
        {
          heading: 'Powers and concatenation',
          body: ['Σⁿ is the set of all strings of length n over Σ, and Σ* is the set of all finite strings over Σ, including ε. Σ⁺ = Σ* − {ε}. Concatenation joins two strings; wᴿ reverses a string.'],
          math: String.raw`\Sigma^* = \bigcup_{n \ge 0} \Sigma^n, \qquad |\Sigma^*| = \infty \text{ for every non-empty } \Sigma`,
        },
      ],
      examples: [
        { title: 'Counting strings', body: 'Over Σ = {a, b}: Σ⁰ = {ε}, Σ¹ = {a, b}, Σ² = {aa, ab, ba, bb}. In general |Σⁿ| = |Σ|ⁿ.' },
        { title: 'A word over {0,1}', body: 'w = 0110 has length 4, wᴿ = 0110, and the prefix of length 2 is 01. The string 012 is not a word over {0,1}.' },
      ],
      practice: [
        { question: 'How many strings of length 3 exist over Σ = {a, b, c}? List Σ⁰.', answer: '3³ = 27 strings of length 3. Σ⁰ = {ε}.' },
        { question: 'Is ε the same as the empty set ∅?', answer: 'No. ε is a string of length 0; ∅ is a set with no elements. {ε} is a language with one string, while ∅ is a language with no strings.' },
      ],
    },
    {
      id: 'u1-languages',
      title: 'Languages and language operations',
      summary: 'A language is a set of strings. Regular operations combine languages into new languages.',
      intro: 'A language over Σ is any subset L ⊆ Σ*. Languages can be finite or infinite, and they can be described by machines, grammars or expressions.',
      sections: [
        {
          heading: 'Regular operations',
          body: ['Union L ∪ M contains strings in either language. Concatenation LM contains xy with x ∈ L and y ∈ M. Kleene star L* contains every concatenation of zero or more strings from L.'],
          math: String.raw`L^* = \{\varepsilon\} \cup L \cup LL \cup LLL \cup \cdots`,
        },
        {
          heading: 'More operations',
          body: ['Complement uses strings over Σ*: L̄ = Σ* − L. Intersection is L ∩ M. The reverse Lᴿ contains the reversals of strings in L. A language is regular if some finite automaton accepts it.'],
          bullets: [
            'L · ∅ = ∅ and L · {ε} = L.',
            '∅* = {ε}; {ε}* = {ε}.',
            'Σ* − L is defined relative to the alphabet Σ.',
          ],
        },
      ],
      examples: [
        { title: 'Finite languages', body: 'L = {a, bb} and M = {ε, a}. Then LM = {a, aa, bb, bba}. Union L ∪ M = {ε, a, bb}. Concatenation is not commutative: {a}{b} = {ab}, but {b}{a} = {ba}.' },
        { title: 'An infinite language', body: 'L = {aⁿbⁿ | n ≥ 0} = {ε, ab, aabb, aaabbb, …} is infinite but not regular. A pushdown automaton or CFG can describe it.' },
      ],
      practice: [
        { question: 'Let L = {0} and M = {1}. Describe LM, ML and (L ∪ M)*.', answer: 'LM = {01}; ML = {10}; (L ∪ M)* = {0,1}* = all binary strings.' },
        { question: 'Show that L* always contains ε.', answer: 'By definition L* is the union of Lⁿ for n ≥ 0, and L⁰ = {ε}. The star allows zero repetitions.' },
      ],
    },
    {
      id: 'u1-machines',
      title: 'Computational models at a glance',
      summary: 'From finite automata to Turing machines: what each model can remember and decide.',
      intro: 'A computational model is a precise mathematical machine that reads input and produces a result. Stronger models gain memory, and with it the power to recognise more languages.',
      sections: [
        {
          heading: 'The hierarchy',
          body: ['Finite automata have a finite amount of memory and recognise regular languages. Pushdown automata add a stack and recognise context-free languages. Turing machines add an unbounded read/write tape and recognise recursively enumerable languages.'],
          bullets: [
            'DFA / NFA / ε-NFA: finite state control → regular languages.',
            'PDA: finite control + stack → context-free languages.',
            'Turing machine: finite control + unbounded tape → recursively enumerable languages.',
            'Regular ⊂ Context-free ⊂ Decidable ⊂ Recursively enumerable.',
          ],
        },
        {
          heading: 'Machines decide, recognisers accept',
          body: ['A decider halts on every input and answers yes or no. A recogniser is allowed to loop on strings it does not accept. For finite automata, every accept-by-final-state machine is automatically a decider because the input is finite and the machine reads it once.'],
        },
      ],
      examples: [
        { title: 'Same task, different tools', body: 'The language of binary strings ending in 1 needs only two DFA states. The language {0ⁿ1ⁿ} needs a stack, because no fixed amount of memory can count arbitrarily many 0s.' },
        { title: 'A Turing machine can simulate the others', body: 'A TM can simulate a DFA, NFA, PDA, or even another TM. This is the idea behind the Universal Turing Machine.' },
      ],
      practice: [
        { question: 'Which model is the weakest and which is the strongest in the hierarchy above?', answer: 'The finite automaton is the weakest; the Turing machine is the strongest. Each class contains the previous one.' },
        { question: 'Why can a finite automaton not recognise {0ⁿ1ⁿ | n ≥ 0}?', answer: 'It would need to remember an unbounded count of 0s to compare with the number of 1s. A finite automaton has only finitely many states, so its memory is fixed. The pumping lemma makes this formal.' },
      ],
      lab: { label: 'Open the Automata Designer', page: 'designer' },
      demo: { kind: 'machine', machineType: 'dfa', machine: sampleEndsWith1(), defaultInput: '1011', note: 'This two-state DFA accepts binary strings that end in 1. Try 1011, 1010 and 1.' },
    },
  ],
};

export const UNIT_2: LearningUnit = {
  id: 'unit-2',
  number: 2,
  title: 'Finite Automata',
  subtitle: 'DFA, NFA, ε-NFA, equivalence and minimization',
  topics: [
    {
      id: 'u2-dfa',
      title: 'Deterministic finite automata',
      summary: 'One state, one move per symbol: the formal definition and how a DFA runs.',
      intro: 'A DFA reads its input from left to right, one symbol at a time. Its next state is completely determined by the current state and the symbol read.',
      sections: [
        {
          heading: 'Formal definition',
          body: ['A deterministic finite automaton is a 5-tuple M = (Q, Σ, δ, q₀, F). Q is a finite set of states, Σ is the input alphabet, q₀ ∈ Q is the start state, F ⊆ Q is the set of accepting states, and δ : Q × Σ → Q is the transition function.'],
          math: String.raw`M = (Q, \Sigma, \delta, q_0, F), \qquad \delta: Q \times \Sigma \to Q`,
        },
        {
          heading: 'Acceptance',
          body: ['Extend δ to strings: δ*(q, ε) = q and δ*(q, xa) = δ(δ*(q, x), a). M accepts w if δ*(q₀, w) ∈ F. The set of all accepted strings is the language L(M). A DFA must define exactly one move for every state-symbol pair to be complete.'],
          math: String.raw`L(M) = \{\, w \in \Sigma^* \mid \delta^*(q_0, w) \in F \,\}`,
        },
      ],
      examples: [
        { title: 'Binary strings ending in 1', body: 'States q0 (initial) and q1 (accepting). On 0 every state goes to q0; on 1 every state goes to q1. The final state remembers only the last symbol read.' },
        { title: 'Trace', body: 'Input 1011: q0 --1--> q1 --0--> q0 --1--> q1 --1--> q1. The machine ends in q1 ∈ F, so the string is accepted.' },
      ],
      practice: [
        { question: 'Build a DFA over {0,1} that accepts strings with an even number of 1s. Give Q, δ, q₀ and F.', answer: 'Q = {even, odd}, q₀ = even, F = {even}. δ(even,0)=even, δ(even,1)=odd, δ(odd,0)=odd, δ(odd,1)=even.' },
        { question: 'Why is a DFA with a missing transition called incomplete?', answer: 'Because δ must be a total function on Q × Σ. If some pair has no move, the machine cannot process every possible input; it is not a complete DFA. TOC LAB reports this as INCOMPLETE AUTOMATON instead of rejecting.' },
      ],
      lab: { label: 'Build and simulate a DFA', page: 'designer' },
      demo: { kind: 'machine', machineType: 'dfa', machine: sampleEndsWith1(), defaultInput: '1011', note: 'A complete DFA over {0,1} for “ends in 1”. The verdict is computed by the same engine as the designer.' },
    },
    {
      id: 'u2-nfa',
      title: 'Nondeterministic finite automata',
      summary: 'Several possible moves at once, and why nondeterminism does not add language power.',
      intro: 'An NFA may have zero, one, or several transitions for a state and symbol. It accepts a string if at least one possible computation path ends in an accepting state.',
      sections: [
        {
          heading: 'Formal definition',
          body: ['An NFA replaces the transition function with a relation, or equivalently a function into sets of states. A string is accepted when some path labelled by the string reaches a state in F.'],
          math: String.raw`\delta: Q \times \Sigma \to 2^Q, \qquad w \in L(N) \iff \exists \text{ path } q_0 \xrightarrow{w} q_f \in F`,
        },
        {
          heading: 'Tracking a set of states',
          body: ['A simulator keeps the set S of states reachable after reading each prefix. Start with S = {q₀}. For symbol a, the next set is the union of δ(q, a) over q ∈ S. After the last symbol, accept if S ∩ F is non-empty.'],
          math: String.raw`S_{i+1} = \bigcup_{q \in S_i} \delta(q, a_{i+1}), \qquad S_0 = \{q_0\}`,
        },
      ],
      examples: [
        { title: 'Strings containing ab', body: 'q0 loops on a and b. On a, the NFA may stay in q0 or move to q1. From q1, b leads to the accepting state q2. The machine “guesses” where the substring ab starts.' },
        { title: 'Active sets on aab', body: 'Start {q0}. After a: {q0, q1}. After a: {q0, q1}. After b: {q0, q2}. q2 is accepting, so aab is accepted. The path q0 → q1 → q2 is one accepting computation.' },
      ],
      practice: [
        { question: 'Why does the NFA for strings ending in a need only 2 states?', answer: 'It guesses that the current symbol is the last one. State q0 reads all symbols and loops; on a it can also move to an accepting state, which has no outgoing moves. If more input follows, that path dies, but another path can still be alive.' },
        { question: 'Show that every DFA is also an NFA.', answer: 'Treat each DFA transition δ(q,a) = p as the NFA move δ′(q,a) = {p}. Every computation has exactly one path, so the accepted language is unchanged.' },
      ],
      lab: { label: 'Build an NFA and inspect its paths', page: 'designer' },
      demo: { kind: 'machine', machineType: 'nfa', machine: sampleContainsAB(), defaultInput: 'aab', note: 'An NFA for “contains ab”. On input aab the active set becomes {q0, q1} and then includes the accepting state q2.' },
    },
    {
      id: 'u2-enfa',
      title: 'ε-NFA and ε-closures',
      summary: 'Transitions that consume no input, and the closure operation that gives them meaning.',
      intro: 'An ε-NFA may change state without reading a symbol. ε-transitions make constructions simpler, especially when converting regular expressions to automata.',
      sections: [
        {
          heading: 'ε-closure',
          body: ['The ε-closure of a state q, written ECLOSE(q), is the set of states reachable from q using zero or more ε-transitions. For a set S, take the union over all states in S. A state is always in its own ε-closure.'],
          math: String.raw`ECLOSE(S) = \{\, p \mid \exists q \in S : q \xrightarrow{\varepsilon^*} p \,\}`,
        },
        {
          heading: 'Simulation rule',
          body: ['Start with ECLOSE({q₀}). For the next symbol a, first move on a from every state in the current set, then take the ε-closure of all reached states. Accept if the final set contains an accepting state. ε-transitions may be cyclic; the closure algorithm uses a visited set so cycles terminate.'],
          math: String.raw`S_0 = ECLOSE(\{q_0\}), \qquad S_{i+1} = ECLOSE\!\left(\bigcup_{q \in S_i} \delta(q, a_{i+1})\right)`,
        },
      ],
      examples: [
        { title: 'Strings ending in a', body: 'q0 loops on a and b and has an ε-transition to q1. From q1, reading a leads to the accepting state q2. Initially ECLOSE({q0}) = {q0, q1}, so the machine is ready both to keep scanning and to accept the last a.' },
        { title: 'Accepts ε', body: 'If the start state reaches an accepting state through ε-transitions only, then ε is accepted. The initial ε-closure already contains an accepting state.' },
      ],
      practice: [
        { question: 'For states q0 --ε--> q1 --ε--> q2 and q2 --ε--> q0, find ECLOSE({q1}).', answer: 'Starting at q1, follow ε to q2 and q0, then back to q1. ECLOSE({q1}) = {q0, q1, q2}.' },
        { question: 'When is an ε-transition useful in a construction?', answer: 'It lets one component hand control to another without consuming input, for example to choose a branch in a union, to loop in a star, or to jump into an accepting phase.' },
      ],
      lab: { label: 'Create an ε-NFA and watch closures', page: 'designer' },
      demo: { kind: 'machine', machineType: 'enfa', machine: sampleEnfaEndsWithA(), defaultInput: 'baba', note: 'An ε-NFA for “ends in a”. Try a, ab, baba and the empty string. The initial ε-closure includes q1.' },
    },
    {
      id: 'u2-equivalence',
      title: 'Equivalence, subset construction and minimization',
      summary: 'NFA to DFA, ε-NFA to NFA, and merging states that behave the same.',
      intro: 'Nondeterminism does not make a machine more powerful: every NFA and every ε-NFA has an equivalent DFA. Minimization then gives the smallest DFA for the same language, unique up to renaming.',
      sections: [
        {
          heading: 'Subset construction',
          body: ['Each DFA state represents a set of NFA states. Start with the ε-closure of the NFA start set. For each subset S and symbol a, compute the reachable set move(S, a), close it under ε if needed, and make it a new DFA state. Mark a subset accepting when it contains an NFA accepting state. Including the empty subset gives a complete DFA with a dead state.'],
          math: String.raw`Q_{\mathrm{DFA}} \subseteq 2^{Q_{\mathrm{NFA}}}, \qquad \delta_{\mathrm{DFA}}(S, a) = ECLOSE(\mathrm{move}(S,a))`,
        },
        {
          heading: 'ε-NFA to NFA, and minimization',
          body: ['To remove ε-transitions, add a new initial state and fold ε-closures into every move, or use subset construction directly to reach a DFA. To minimize a complete DFA, remove unreachable states, split into accepting and non-accepting blocks, then repeatedly refine a block whenever two of its states move to different blocks on some symbol.'],
          bullets: [
            'Two states are equivalent when every suffix leads both to acceptance or both to rejection.',
            'The refinement process stops at the coarsest stable partition.',
            'The minimized DFA is unique for the language and has no unreachable states.',
          ],
        },
      ],
      examples: [
        { title: 'NFA → DFA', body: 'For the “contains ab” NFA over {a,b}, reachable subsets from {q0} are {q0}, {q0,q1}, {q0,q2} and {q0,q1,q2}. The last three are all accepting because they contain q2. Subset construction builds a complete DFA with 4 states.' },
        { title: 'Merging equivalent states', body: 'In a DFA where states D and E are both accepting and both move to {D,E} on every symbol, D and E can never be told apart. They merge into one block. A separate non-accepting sink with self-loops on all symbols stays in its own block.' },
      ],
      practice: [
        { question: 'Why can subset construction produce exponentially many DFA states?', answer: 'A DFA state is a subset of the NFA states. With n NFA states there are up to 2ⁿ subsets, and some NFAs really need that many DFA states.' },
        { question: 'A complete DFA has accepting block {D,E}. Is merging D and E always correct?', answer: 'Only if refinement never separates them. If D and E move to different blocks on some symbol, they are distinguishable and must stay separate. The algorithm checks all symbols before accepting a block as final.' },
      ],
      lab: { label: 'Run conversion algorithms', page: 'conversions' },
      demo: { kind: 'machine', machineType: 'nfa', machine: sampleContainsAB(), defaultInput: 'abab', note: 'After running, open Conversion Lab → NFA → DFA to see the subsets generated for this machine.' },
    },
  ],
};
