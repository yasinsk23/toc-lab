# TOC LAB — Theory of Computation Engineering Platform

An interactive workshop for formal languages and computation: draw automata on a canvas, simulate them step by step, read plain-language explanations, and practice with challenges and labs.

**Live site:** https://yasinsk23.github.io/toc-lab/

## Features

- **Automata Designer** — draw and simulate DFA, NFA and ε-NFA machines
- **Proof Studio** — full trace, explanation and report for the current run
- **Learning Center** — seven units of lessons with worked examples and live demos
- **Challenges** — practice tasks checked by real simulation
- **Conversion Lab** — NFA → DFA, ε-NFA → NFA, minimization, DFA → regex
- **Regular Expressions** — parse an expression and build its Thompson ε-NFA
- **Grammar Lab** — derivations, parse trees, ambiguity, simplification and CNF
- **Pushdown Automata & Turing Machine Labs** — run machines with full traces

All projects are stored locally in your browser.

## Development

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # production build into dist/
npm test
```

## Deployment

The site is published with GitHub Pages from the `gh-pages` branch. To update it:

```bash
npm run build
# publish dist/ to the gh-pages branch
```
