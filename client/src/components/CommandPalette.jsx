import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@clerk/clerk-react'
import axios from 'axios'
import {
  Search,
  X,
  FileText,
  SquarePen,
  Code2,
  Briefcase,
  Zap,
  Sparkles,
  FolderOpen,
  LayoutDashboard,
  Clock,
  ArrowRight
} from 'lucide-react'

// Searchable Platform Destinations
const searchCatalog = [
  {
    id: 'write-article',
    title: 'Research & Writing',
    description: 'Write articles, analytical reports & rewrite content',
    keywords: ['article', 'write', 'blog', 'essay', 'report', 'content', 'rewrite'],
    path: '/ai/write-article',
    icon: SquarePen,
    color: 'text-indigo-600 bg-indigo-50'
  },
  {
    id: 'documents',
    title: 'Document Intelligence',
    description: 'Chat with uploaded documents, compare PDFs & summaries',
    keywords: ['document', 'pdf', 'chat', 'upload', 'file', 'read', 'doc', 'summary', 'compare'],
    path: '/ai/documents',
    icon: FileText,
    color: 'text-blue-600 bg-blue-50'
  },
  {
    id: 'developer',
    title: 'Developer Assistant',
    description: 'Generate code, security reviews & automated unit tests',
    keywords: ['code', 'developer', 'javascript', 'python', 'programming', 'tests', 'debug', 'syntax'],
    path: '/ai/quick-code',
    icon: Code2,
    color: 'text-purple-600 bg-purple-50'
  },
  {
    id: 'career',
    title: 'Career Assistant',
    description: 'Resume ATS score, 8-week learning roadmap & interview prep',
    keywords: ['career', 'resume', 'job', 'interview', 'ats', 'roadmap', 'cv', 'skills'],
    path: '/ai/career',
    icon: Briefcase,
    color: 'text-emerald-600 bg-emerald-50'
  },
  {
    id: 'workflows',
    title: 'Workflow Automation',
    description: 'Multi-step autonomous pipelines connecting docs, code & images',
    keywords: ['workflow', 'automation', 'pipeline', 'pipeline 01', 'pipeline 02', 'chain', 'multi-step'],
    path: '/ai/workflows',
    icon: Zap,
    color: 'text-amber-600 bg-amber-50'
  },
  {
    id: 'creative',
    title: 'Creative Studio',
    description: 'Generate high-resolution AI artwork & digital images',
    keywords: ['image', 'photo', 'artwork', 'art', 'draw', 'picture', 'creative'],
    path: '/ai/creative-studio',
    icon: Sparkles,
    color: 'text-rose-600 bg-rose-50'
  },
  {
    id: 'workspace',
    title: 'My Workspace',
    description: 'Manage your uploaded files, projects & creations',
    keywords: ['workspace', 'files', 'library', 'projects', 'folder'],
    path: '/ai/workspace',
    icon: FolderOpen,
    color: 'text-slate-600 bg-slate-100'
  },
  {
    id: 'dashboard',
    title: 'Dashboard',
    description: 'Workspace metrics, quick launchpad & recent creations',
    keywords: ['dashboard', 'home', 'overview', 'stats', 'metrics'],
    path: '/ai',
    icon: LayoutDashboard,
    color: 'text-slate-600 bg-slate-100'
  },
  {
    id: 'history',
    title: 'Usage & History',
    description: 'Audit logs, token usage & operation history',
    keywords: ['history', 'usage', 'tokens', 'credits', 'audit'],
    path: '/ai/usage',
    icon: Clock,
    color: 'text-slate-600 bg-slate-100'
  }
]

export const CommandPalette = ({ isOpen, onClose }) => {
  const navigate = useNavigate()
  const { getToken } = useAuth()
  const [query, setQuery] = useState('')
  const [documents, setDocuments] = useState([])
  const inputRef = useRef(null)

  // Fetch user documents when opened
  useEffect(() => {
    if (!isOpen) return

    const fetchDocs = async () => {
      try {
        const token = await getToken()
        const { data } = await axios.get('/api/workspace/files', {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (data.success) {
          setDocuments(data.files || [])
        }
      } catch (err) {
        console.error('Failed to load documents:', err)
      }
    }

    fetchDocs()
    setQuery('')

    setTimeout(() => {
      inputRef.current?.focus()
    }, 50)
  }, [isOpen])

  // ESC to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  // Filter tools based on query
  const q = query.toLowerCase().trim()

  const matchedTools = q === ''
    ? searchCatalog.slice(0, 6) // Just show the top 6 core tools on open
    : searchCatalog.filter(item => {
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.keywords.some(k => k.includes(q))
        )
      })

  // Filter user uploaded documents
  const matchedDocs = q === ''
    ? []
    : documents.filter(doc => doc.name.toLowerCase().includes(q))

  const handleItemClick = (path) => {
    onClose()
    navigate(path)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
      {/* Background overlay click to close */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Main Dialog */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-10 flex flex-col">
        {/* Top Input Header with obvious Close (X) button */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 bg-white">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type here to search (e.g. article, code, resume, pdf)..."
            className="w-full bg-transparent text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
          />
          {/* Prominent, easy-to-click Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Close (ESC)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[50vh] overflow-y-auto p-2 space-y-1">
          {/* Matched Documents */}
          {matchedDocs.length > 0 && (
            <div className="pb-1 mb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1 block">
                Matching Documents ({matchedDocs.length})
              </span>
              {matchedDocs.map(doc => (
                <div
                  key={doc.id}
                  onClick={() => handleItemClick('/ai/documents')}
                  className="px-3 py-2 rounded-xl hover:bg-indigo-50/80 transition-colors cursor-pointer flex items-center justify-between group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate group-hover:text-indigo-600">
                        {doc.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {(doc.size_bytes / 1024).toFixed(0)} KB • Click to open in Document Intelligence
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                </div>
              ))}
            </div>
          )}

          {/* Matched Tools */}
          {matchedTools.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1 block">
                {q === '' ? 'Available Tools' : `Matching Tools (${matchedTools.length})`}
              </span>
              {matchedTools.map(item => {
                const Icon = item.icon
                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item.path)}
                    className="px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`p-2 rounded-lg shrink-0 ${item.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-600">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-600 shrink-0" />
                  </div>
                )
              })}
            </div>
          )}

          {/* Empty state when no matches */}
          {matchedTools.length === 0 && matchedDocs.length === 0 && (
            <div className="py-8 text-center text-slate-400">
              <p className="text-xs font-medium text-slate-600">No results found for "{query}"</p>
              <p className="text-[11px] text-slate-400 mt-1">Try searching for "write", "resume", "pdf", or "code"</p>
            </div>
          )}
        </div>

        {/* Simple Bottom Bar */}
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>Click any item to open</span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
          >
            Close (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}

export default CommandPalette
