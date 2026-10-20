import React, { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import toast from 'react-hot-toast'
import { Copy, Check } from 'lucide-react'
import Prism from 'prismjs'
import 'prismjs/components/prism-javascript'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-python'
import 'prismjs/components/prism-java'
import 'prismjs/components/prism-c'
import 'prismjs/components/prism-cpp'
import 'prismjs/components/prism-csharp'
import 'prismjs/components/prism-sql'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-rust'
import 'prismjs/components/prism-go'
import 'prismjs/themes/prism-tomorrow.css'

/**
 * Normalizes Markdown text from various LLM sources:
 * - Fixes table rows accidentally joined with `||` instead of newlines
 * - Ensures blank lines around tables so CommonMark parser recognizes them
 * - Cleans up raw LaTeX expressions into legible readable symbols
 */
export const preprocessMarkdown = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return ''

  // Split content by code fences (```) so we don't accidentally mutate code blocks
  const parts = rawText.split(/(```[\s\S]*?```)/g)

  const processedParts = parts.map((part) => {
    // If it's a code block, leave it untouched
    if (part.startsWith('```')) return part

    let text = part

    // 1. Fix accidental `||` table row concatenations from LLMs (e.g. `| cell A || :--- | :--- || cell B |`)
    // Converts `| ... ||` into `| ... |\n|`
    text = text.replace(/\|\s*\|(?!\s*-)/g, '|\n|')
    text = text.replace(/\|\s*\|(?=\s*-)/g, '|\n|')

    // 2. Ensure blank lines before and after Markdown tables so CommonMark parses them as tables
    text = text.replace(/([^\n])\n(\|[^\n]+\|)\n/g, '$1\n\n$2\n')
    text = text.replace(/\n(\|[^\n]+\|)\n([^\n\|])/g, '\n$1\n\n$2')

    // 3. Clean common LaTeX artifacts for instant visual legibility
    text = text.replace(/\\\text\{([^}]+)\}/g, '$1')
    text = text.replace(/\\text\{([^}]+)\}/g, '$1')
    text = text.replace(/\^\\circ\s*C|\^\\circ\\text\{C\}|\^\\circ\s*\\text\{C\}/gi, '°C')
    text = text.replace(/\\times/g, '×')
    text = text.replace(/\\pm/g, '±')
    text = text.replace(/\\approx/g, '≈')
    text = text.replace(/\\le|\\leq/g, '≤')
    text = text.replace(/\\ge|\\geq/g, '≥')
    text = text.replace(/\$([0-9\.\s\w°C\+\-\*\/\(\)\=]+)\$/g, '$1') // unwrap simple inline $...$ math

    return text
  })

  return processedParts.join('')
}

/**
 * Universal, Highly Readable Markdown Renderer
 * Standardized across Visionary.ai to ensure rich tables, clear headings,
 * legible bullets, and code blocks everywhere.
 */
export const MarkdownRenderer = ({ content, className = '', dark = false }) => {
  if (!content) return null

  const normalized = preprocessMarkdown(content)

  return (
    <div
      className={`markdown-content text-sm sm:text-[15px] leading-relaxed ${
        dark
          ? 'text-slate-100 selection:bg-indigo-900 selection:text-white'
          : 'text-slate-800 selection:bg-indigo-100'
      } ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Headings
          h1: ({ children }) => (
            <h1
              className={`text-xl sm:text-2xl font-extrabold mt-6 mb-3 pb-2 border-b tracking-tight flex items-center gap-2 ${
                dark
                  ? 'text-white border-slate-700'
                  : 'text-slate-900 border-slate-200'
              }`}
            >
              <span className="w-1.5 h-5 bg-indigo-500 rounded-full inline-block shrink-0" />
              <span>{children}</span>
            </h1>
          ),
          h2: ({ children }) => (
            <h2
              className={`text-base sm:text-lg font-bold mt-5 mb-2.5 tracking-tight flex items-center gap-2 ${
                dark ? 'text-slate-100' : 'text-slate-900 text-indigo-950'
              }`}
            >
              <span className="w-1 h-4 bg-indigo-400 rounded-full inline-block shrink-0" />
              <span>{children}</span>
            </h2>
          ),
          h3: ({ children }) => (
            <h3
              className={`text-sm sm:text-base font-bold mt-4 mb-2 tracking-tight ${
                dark ? 'text-slate-200' : 'text-slate-800'
              }`}
            >
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4
              className={`text-xs sm:text-sm font-semibold uppercase tracking-wider mt-3 mb-1.5 ${
                dark ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              {children}
            </h4>
          ),

          // Paragraphs & Inline Text
          p: ({ children }) => (
            <p
              className={`leading-relaxed my-2.5 text-sm sm:text-[15px] ${
                dark ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              {children}
            </p>
          ),
          strong: ({ children }) => (
            <strong
              className={`font-bold px-1 py-0.5 rounded text-[13.5px] ${
                dark
                  ? 'text-white bg-slate-800/90'
                  : 'text-slate-900 bg-slate-100/80'
              }`}
            >
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className={`italic ${dark ? 'text-slate-300' : 'text-slate-800'}`}>
              {children}
            </em>
          ),

          // Lists
          ul: ({ children }) => (
            <ul
              className={`my-3 space-y-1.5 pl-5 list-disc text-sm sm:text-[15px] ${
                dark
                  ? 'text-slate-200 marker:text-indigo-400'
                  : 'text-slate-700 marker:text-indigo-600'
              }`}
            >
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol
              className={`my-3 space-y-1.5 pl-5 list-decimal font-medium text-sm sm:text-[15px] ${
                dark
                  ? 'text-slate-200 marker:text-indigo-400'
                  : 'text-slate-700 marker:text-indigo-600'
              }`}
            >
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li
              className={`leading-relaxed pl-1 font-normal ${
                dark ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              {children}
            </li>
          ),

          // Tables (GFM)
          table: ({ children }) => (
            <div
              className={`my-5 overflow-hidden rounded-xl border shadow-2xs ${
                dark
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-slate-200/90 bg-white'
              }`}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  {children}
                </table>
              </div>
            </div>
          ),
          thead: ({ children }) => (
            <thead
              className={`border-b text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                dark
                  ? 'bg-slate-800/90 border-slate-700 text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody
              className={`divide-y ${
                dark
                  ? 'divide-slate-800 bg-slate-900 text-slate-200'
                  : 'divide-slate-100 bg-white'
              }`}
            >
              {children}
            </tbody>
          ),
          tr: ({ children }) => (
            <tr
              className={`transition-colors ${
                dark ? 'hover:bg-slate-800/50' : 'hover:bg-indigo-50/30'
              }`}
            >
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th
              className={`py-3 px-4 font-bold border-r last:border-r-0 whitespace-nowrap ${
                dark
                  ? 'text-slate-200 border-slate-700'
                  : 'text-slate-800 border-slate-200/80'
              }`}
            >
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td
              className={`py-3 px-4 leading-relaxed border-r last:border-r-0 font-normal align-top ${
                dark
                  ? 'text-slate-300 border-slate-800'
                  : 'text-slate-700 border-slate-100'
              }`}
            >
              {children}
            </td>
          ),

          // Blockquotes
          blockquote: ({ children }) => (
            <blockquote
              className={`border-l-4 pl-4 py-2.5 my-3.5 rounded-r-xl italic text-sm ${
                dark
                  ? 'border-indigo-400 bg-indigo-950/40 text-indigo-200'
                  : 'border-indigo-600 bg-indigo-50/50 text-slate-700'
              }`}
            >
              {children}
            </blockquote>
          ),

          // Code
          code: ({ inline, className, children, ...props }) => {
            const codeString = String(children).replace(/\n$/, '')
            const isInline = inline || !codeString.includes('\n')

            if (isInline) {
              return (
                <code
                  className={`px-1.5 py-0.5 rounded-md font-mono text-xs font-semibold border ${
                    dark
                      ? 'bg-slate-800 text-emerald-300 border-slate-700'
                      : 'bg-slate-100 text-indigo-700 border-slate-200/80'
                  }`}
                >
                  {children}
                </code>
              )
            }

            return (
              <CodeBlock code={codeString} className={className} />
            )
          },

          // Horizontal rule
          hr: () => (
            <hr
              className={`my-6 border-t ${
                dark ? 'border-slate-800' : 'border-slate-200'
              }`}
            />
          )
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  )
}

const CodeBlock = ({ code, className = '' }) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    toast.success('Clean code copied!')
    setTimeout(() => setCopied(false), 2000)
  }

  // Extract language from className like language-python or language-js
  const langMatch = /language-(\w+)/.exec(className || '')
  let lang = langMatch ? langMatch[1].toLowerCase() : 'text'

  const langMap = {
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    sh: 'bash',
    shell: 'bash',
    cs: 'csharp',
    'c++': 'cpp'
  }
  if (langMap[lang]) lang = langMap[lang]

  const grammar = Prism.languages[lang]
  const highlighted = grammar ? Prism.highlight(code, grammar, lang) : null

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-slate-800 bg-[#1d1f21] shadow-xl">
      <div className="px-4 py-2.5 bg-slate-900/90 text-slate-400 text-[11px] font-mono flex items-center justify-between border-b border-slate-800 select-none">
        <span className="uppercase font-bold tracking-wider text-indigo-400 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
          {lang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer text-xs font-semibold"
          title="Copy clean code"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy Code'}</span>
        </button>
      </div>
      <pre className="p-4 sm:p-5 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed bg-[#1d1f21] text-slate-100">
        {highlighted ? (
          <code dangerouslySetInnerHTML={{ __html: highlighted }} />
        ) : (
          <code>{code}</code>
        )}
      </pre>
    </div>
  )
}

export default MarkdownRenderer
