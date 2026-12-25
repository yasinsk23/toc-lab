import type { LearningUnit } from './types';

export const UNIT_5: LearningUnit = {
  id: 'unit-5',
  number: 5,
  title: 'Pushdown Automata',
  subtitle: 'Finite control plus a stack: the machine model for context-free languages',
  topics: [
    {
      id: 'u5-pda',
      title: 'The pushdown automaton model',
      summary: 'How a PDA reads input and uses an unbounded stack to remember information.',
      intro: 'A pushdown automaton is a finite automaton with a stack. It can push symbols onto the stack and pop them later, which gives it unlimited memory in one direction.',
      sections: [
        {
          heading: 'Definition',
          body: ['A PDA is a 6-tuple M = (Q, Σ, Γ, δ, q₀, F). Q is the set of states, Σ the input alphabet, Γ the stack alphabet, q₀ the initial state, F the set of accepting states, and δ the transition relation. A transition reads an input symbol (or ε), pops the top stack symbol, and pushes a string.'],
          math: String.raw`\delta: Q \times (\Sigma \cup \{\varepsilon\}) \times \Gamma \to 2^{Q \times \Gamma^*}`,
        },
        {
          heading: 'Stack conventions',
          body: ['The stack starts with an initial symbol, often Z, that marks the bottom. In TOC LAB the stack is shown top first. A transition written (a, X → YZ) reads a, pops X, and pushes YZ with Y on top. Using pop = ε means the stack is not inspected; push = ε means nothing is pushed.'],
        },
      ],
      examples: [
        { title: 'aⁿbⁿ by final state', body: 'In q0, push an A for every a. On the first b, move to q1 and pop one A for each b. When input ends and the top is Z, move to the accepting state q2.' },
      ],
      practice: [
        { question: 'Why can a PDA recognise {aⁿbⁿ} but a DFA cannot?', answer: 'The PDA pushes one stack symbol per a and pops one per b, so it compares the counts exactly. Its stack is unbounded, while a DFA has only finitely many states.' },
        { question: 'What does the transition (ε, Z → Z) do?', answer: 'It reads no input, leaves the top Z on the stack, and may change state. It is often used to move to an accepting state after all input is read.' },
      ],
      lab: { label: 'Open the PDA Lab', page: 'pda' },
    },
    {
      id: 'u5-pda-acceptance',
      title: 'Acceptance and nondeterminism',
      summary: 'Acceptance by final state or by empty stack, and the role of nondeterministic guesses.',
      intro: 'A PDA accepts a string when some computation consumes all input and ends in an accepting configuration. The two standard conventions, final state and empty stack, are equally powerful.',
      sections: [
        {
          heading: 'Acceptance conditions',
          body: ['Acceptance by final state: all input is read and the current state is in F. Acceptance by empty stack: all input is read and the stack is empty. A machine can be converted from one convention to the other with small modifications.'],
        },
        {
          heading: 'Nondeterministic search',
          body: ['A PDA may have several valid moves in one configuration. TOC LAB explores configurations with breadth-first search, so the first accepting configuration it finds has the fewest steps. It bounds the search in steps and configurations.'],
        },
      ],
      examples: [
        { title: 'Guessing the middle', body: 'For palindromes wwᴿ, the PDA pushes symbols in phase one, guesses the middle nondeterministically with an ε-move, and then pops while matching input in phase two.' },
      ],
      practice: [
        { question: 'Why does a PDA need nondeterminism for {wwᴿ}?', answer: 'The machine must guess where the first half ends and the second half starts. With nondeterminism it can try the guess, and the simulation accepts if any guess works.' },
      ],
      lab: { label: 'Simulate a PDA configuration by configuration', page: 'pda' },
    },
    {
      id: 'u5-pda-cfg',
      title: 'PDA and CFG equivalence',
      summary: 'Context-free grammars and pushdown automata describe exactly the same languages.',
      intro: 'Every context-free language has a PDA, and every language accepted by a PDA is context-free. This is the central equivalence for context-free languages.',
      sections: [
        {
          heading: 'Two directions',
          body: ['CFG → PDA: the PDA simulates a leftmost derivation. It keeps the current sentential form on the stack, replaces the top variable with the right side of a rule, and matches terminals against the input. PDA → CFG: each variable describes strings that take the machine from one state with one stack to another.'],
          math: String.raw`L\ \text{is context-free} \iff \exists\ \text{PDA } M \text{ with } L(M) = L`,
        },
        {
          heading: 'Consequences',
          body: ['Pumping, closure and parsing results for one model transfer to the other. Context-free languages are closed under union, concatenation and star, but not under intersection or complement.'],
        },
      ],
      examples: [
        { title: 'Grammar to PDA in one sentence', body: 'For S → aSb | ε, the PDA starts with S on the stack. It replaces S by aSb or ε, and matches each terminal a or b against the next input symbol.' },
      ],
      practice: [
        { question: 'Are context-free languages closed under intersection?', answer: 'No. The intersection of the context-free languages {aⁿbⁿcᵐ} and {aᵐbⁿcⁿ} is {aⁿbⁿcⁿ}, which is not context-free.' },
      ],
    },
  ],
};

export const UNIT_6: LearningUnit = {
  id: 'unit-6',
  number: 6,
  title: 'Turing Machines',
  subtitle: 'An unbounded tape, the Church–Turing thesis, deciders and recognisers',
  topics: [
    {
      id: 'u6-tm',
      title: 'The Turing machine model',
      summary: 'Finite control plus a read/write tape that can move in both directions.',
      intro: 'A Turing machine is the strongest standard model of computation. It has a finite set of states, an unbounded tape divided into cells, and a head that reads and writes one cell at a time.',
      sections: [
        {
          heading: 'Definition',
          body: ['A deterministic single-tape Turing machine is a 7-tuple M = (Q, Σ, Γ, δ, q₀, q_accept, q_reject). Q is the state set, Σ the input alphabet not containing the blank symbol ⊔, Γ the tape alphabet containing Σ and ⊔, q₀ the start state, and δ : Q × Γ → Q × Γ × {L, R}.'],
          math: String.raw`M = (Q, \Sigma, \Gamma, \delta, q_0, q_{accept}, q_{reject}), \qquad \delta: Q \times \Gamma \to Q \times \Gamma \times \{L,R\}`,
        },
        {
          heading: 'How a step works',
          body: ['In one step, the machine reads the symbol under the head, writes a new symbol there, moves the head one cell left or right, and enters a new state. If it enters q_accept it accepts; if it enters q_reject or no transition exists, it rejects. The tape is initially the input string followed by blanks.'],
        },
      ],
      examples: [
        { title: 'Deciding 0ⁿ1ⁿ', body: 'The sample machine matches each 0 with one 1. It crosses out a 0, crosses out the leftmost 1, and moves back to the start of the remaining input. When no input symbols remain it accepts; a mismatch rejects.' },
        { title: 'Even number of b\'s', body: 'The machine scans right, remembers parity in its state, and accepts or rejects when it reads the first blank.' },
      ],
      practice: [
        { question: 'Why can a Turing machine recognise languages that no PDA can?', answer: 'Its tape is unbounded and can be read and rewritten in any order. A PDA can only access the top of its stack, while a TM can move its head back and forth and reuse tape cells.' },
        { question: 'What happens when a TM has no transition for the current state and symbol?', answer: 'In the TOC LAB convention, the machine halts and rejects. This is the same as taking a transition to an explicit rejecting state.' },
      ],
      lab: { label: 'Open the Turing Machine Lab', page: 'turing' },
    },
    {
      id: 'u6-tm-variants',
      title: 'Variants and the Church–Turing thesis',
      summary: 'Extra tapes, nondeterminism and other models do not change what can be computed.',
      intro: 'Many variations of Turing machines exist. They may be faster or easier to program, but they accept the same class of languages and compute the same functions.',
      sections: [
        {
          heading: 'Common variants',
          body: ['Multitape TMs can be simulated by a single-tape TM with a large slowdown. Nondeterministic TMs are simulated by a deterministic TM that searches the computation tree breadth-first. TMs with a stay-in-place option or a two-way infinite tape are equivalent to the standard model.'],
          bullets: [
            'Multitape TM: one tape per work area, simulated with track marks on one tape.',
            'Nondeterministic TM: accept if some branch halts and accepts; simulate with breadth-first search.',
            'Church–Turing thesis: any effective computation can be carried out by a Turing machine.',
          ],
        },
        {
          heading: 'Universal Turing machine',
          body: ['A universal TM takes an encoded description of a machine M and an input w, then simulates M on w. This is the idea behind programmable computers: one fixed machine can run any algorithm.'],
        },
      ],
      examples: [
        { title: 'Simulating a DFA on a TM', body: 'Encode the DFA and its input on the tape. The TM keeps the current DFA state in its own finite control and moves the head right across the input, updating the state. It halts and accepts if the final state is accepting.' },
      ],
      practice: [
        { question: 'Does a two-tape TM accept more languages than a single-tape TM?', answer: 'No. A single-tape TM can simulate a two-tape TM by storing both tapes in separate tracks with separators. The language class is identical.' },
      ],
    },
    {
      id: 'u6-decidable',
      title: 'Decidable and recognizable languages',
      summary: 'Halt on every input, or halt only on strings in the language.',
      intro: 'A Turing machine that halts on every input is a decider. A recogniser only has to halt and accept on strings in the language; on other strings it may loop.',
      sections: [
        {
          heading: 'Definitions',
          body: ['A language is Turing-decidable if some TM decides it, meaning it halts on every input and accepts exactly the strings in L. It is Turing-recognizable (recursively enumerable) if some TM accepts exactly the strings in L and may loop on strings outside L. Every decidable language is recognizable.'],
          math: String.raw`\text{Decidable} \subset \text{Recognizable}, \qquad L \text{ decidable} \iff L \text{ and } \bar{L} \text{ recognizable}`,
        },
        {
          heading: 'Closure facts',
          body: ['Decidable languages are closed under complement, union, intersection and concatenation. Recognizable languages are closed under union and intersection, but not under complement. The halting problem is recognizable but not decidable.'],
        },
      ],
      examples: [
        { title: 'A recogniser that is not a decider', body: 'On input (M, w), simulate M on w and accept if it accepts. If M loops on w, this recogniser loops too, so it recognises the acceptance problem without deciding it.' },
      ],
      practice: [
        { question: 'What is the difference between a decider and a recogniser?', answer: 'A decider halts on every input and answers accept or reject. A recogniser must accept every string in the language, but it may loop forever on strings outside it.' },
      ],
    },
  ],
};

export const UNIT_7: LearningUnit = {
  id: 'unit-7',
  number: 7,
  title: 'Computability Explorer',
  subtitle: 'Halting, reductions, undecidability and the limits of algorithms',
  explorer: true,
  topics: [
    {
      id: 'u7-halting',
      title: 'The halting problem',
      summary: 'No program can decide for every program and input whether the program stops.',
      intro: 'The halting problem asks, given a program (or Turing machine) M and an input w, whether M halts on w. Alan Turing proved in 1936 that no algorithm can answer this question for all M and w.',
      sections: [
        {
          heading: 'The diagonal argument',
          body: ['Suppose a decider H(M, w) exists. Build a machine D that, on input M, runs H(M, M): if H says M halts on M, D loops forever; if H says M does not halt on M, D halts. Now ask what D does on input D. If D halts on D, D loops on D. If D loops on D, D halts on D. Both cases are impossible, so H cannot exist.'],
          math: String.raw`D(M) = \begin{cases} \text{loop} & \text{if } H(M,M) = \text{halts} \\ \text{halt} & \text{if } H(M,M) = \text{does not halt} \end{cases}`,
        },
        {
          heading: 'What the explorer can show',
          body: ['The explorer runs the TOC LAB TM simulator on its sample machines and shows real halting behaviour within a step limit. When a machine hits the step limit, the simulator reports STEP LIMIT, not rejection. It cannot prove that a machine loops on all inputs; it only reports what happened within the bound.'],
        },
      ],
      examples: [
        { title: 'Why simulation is not a decision procedure', body: 'If a machine has not halted after 1,000,000 steps, it might halt at step 1,000,001. No fixed step limit can separate “runs forever” from “stops later” for all machines.' },
      ],
      practice: [
        { question: 'Can a simulator with a step limit decide the halting problem?', answer: 'No. It can confirm halting when a machine stops, but when the limit is reached it does not know whether the machine would stop later or run forever.' },
        { question: 'Is the halting problem recognizable?', answer: 'Yes. Run the machine on the input; if it halts, accept. The recogniser halts on every halting input, though it may loop on non-halting inputs.' },
      ],
      lab: { label: 'Try the TM Lab step limit', page: 'turing' },
    },
    {
      id: 'u7-reductions',
      title: 'Reductions and undecidable problems',
      summary: 'Map one problem to another so that a decision procedure transfers.',
      intro: 'A reduction converts instances of problem A into instances of problem B, preserving yes and no answers. If B is decidable, A is decidable. Taking the contrapositive, if A is undecidable, B is undecidable.',
      sections: [
        {
          heading: 'Mapping reductions',
          body: ['A mapping reduction from A to B is a computable function f such that x ∈ A if and only if f(x) ∈ B. A decider for B then gives a decider for A by computing f and running B\'s decider.'],
          math: String.raw`A \le_m B,\qquad x \in A \iff f(x) \in B`,
        },
        {
          heading: 'Undecidable problems from halting',
          body: ['The halting problem reduces to many questions: does M accept at least one string, does M accept every string, are two machines equivalent, does a grammar generate a string. Problems about finite automata are mostly decidable because a DFA can be converted to a canonical minimal form.'],
        },
      ],
      examples: [
        { title: 'Automata equivalence is decidable', body: 'Minimize both DFAs and compare the transition tables up to renaming. This algorithm always halts because minimization has a finite number of partitions of finitely many states.' },
        { title: 'TM equivalence is undecidable', body: 'For any machine M and input w, build M′ that accepts every string if M halts on w, and accepts nothing otherwise. Comparing M′ with a machine that accepts nothing decides whether M halts on w.' },
      ],
      practice: [
        { question: 'What is a mapping reduction?', answer: 'A computable function f that maps instances of one problem to instances of another so that an instance is a yes-instance exactly when its image is a yes-instance.' },
        { question: 'Is DFA equivalence decidable?', answer: 'Yes. Minimize both automata and compare their canonical complete DFAs. This is what TOC LAB reports after minimization.' },
      ],
      lab: { label: 'Minimize a DFA', page: 'conversions' },
    },
    {
      id: 'u7-pcp',
      title: 'The Post Correspondence Problem',
      summary: 'Match top and bottom tile strings in order: simple to state, undecidable in general.',
      intro: 'The Post Correspondence Problem (PCP) gives a list of domino tiles. Each tile has a top string and a bottom string. You ask whether some finite sequence of tiles makes the concatenated top string equal the concatenated bottom string.',
      sections: [
        {
          heading: 'Definition',
          body: ['Given tiles (t₁, b₁), …, (tₖ, bₖ) over an alphabet Σ, a match is a non-empty sequence of indices i₁, …, iₙ such that t_i₁…t_iₙ = b_i₁…b_iₙ. PCP asks whether a match exists. It is undecidable.'],
          math: String.raw`\exists n \ge 1,\ \exists i_1,\dots,i_n:\ t_{i_1}\cdots t_{i_n} = b_{i_1}\cdots b_{i_n}`,
        },
        {
          heading: 'Exploring bounded matches',
          body: ['For small tile sets the explorer searches sequences in breadth-first order up to a fixed length. A match it finds is a proof that the instance has a solution. No match within the bound proves nothing. PCP is used in reductions to show that other problems, including CFG ambiguity, are undecidable.'],
        },
      ],
      examples: [
        { title: 'A small matching instance', body: 'Tiles: (a, aa), (ab, b), (b, a). The sequence 1, 3, 2 gives top a·b·ab = abab and bottom aa·a·b = aaab, so it is not a match. The explorer checks every sequence up to the chosen depth.' },
      ],
      practice: [
        { question: 'If the explorer finds a match, what does that prove?', answer: 'It proves the instance has a solution, because the sequence itself is a witness. Not finding a match within a bound proves nothing about longer sequences.' },
        { question: 'What does PCP have to do with grammars?', answer: 'Bounded PCP is used in the proof that CFG ambiguity is undecidable: a grammar is built from the tiles so that two distinct parse trees correspond exactly to a matching sequence.' },
      ],
      lab: { label: 'Open the Computability Explorer', page: 'learn' },
    },
  ],
};
