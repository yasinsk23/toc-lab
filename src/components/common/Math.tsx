import { useMemo } from 'react';
import katex from 'katex';

interface MathProps {
  tex: string;
  block?: boolean;
  className?: string;
}

/** Render a LaTeX expression with KaTeX. */
export function Math({ tex, block = false, className = '' }: MathProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { displayMode: block, throwOnError: false, strict: 'ignore', output: 'html' });
    } catch {
      return tex;
    }
  }, [tex, block]);
  const Tag = block ? 'div' : 'span';
  return <Tag className={`${block ? 'math-block' : ''} ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
