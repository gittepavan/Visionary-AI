import React, { useEffect, useState } from 'react'
import {
  FolderOpen,
  Plus,
  Search,
  FileText,
  Upload,
  Trash2,
  Star,
  ExternalLink,
  Download,
  Filter,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
  Eye,
  X,
  FileCode,
  Image as ImageIcon,
  Copy,
  Code2,
  Check,
  Globe,
  Lock
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge, Input, EmptyState } from '../components/ui'
import { exportToPdf } from '../utils/exportPdf'
import { MarkdownRenderer } from '../components/MarkdownRenderer'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const Workspace = () => {
  const { getToken } = useAuth()
  const [activeTab, setActiveTab] = useState('projects') // 'projects' | 'files' | 'creations'
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')

  // Data states
  const [projects, setProjects] = useState([])
  const [files, setFiles] = useState([])
  const [creations, setCreations] = useState([])
  const [loading, setLoading] = useState(true)

  // Modals
  const [createProjectOpen, setCreateProjectOpen] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDesc, setNewProjectDesc] = useState('')
  const [newProjectCategory, setNewProjectCategory] = useState('Personal')

  const [uploadFileOpen, setUploadFileOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [targetProjectId, setTargetProjectId] = useState('')

  const [previewText, setPreviewText] = useState(null)
  const [selectedCreation, setSelectedCreation] = useState(null)

  // Clean raw markdown headers and hashes for neat, elegant card previews
  const formatCleanSnippet = (text) => {
    if (!text) return ''
    return text
      .replace(/#+\s+/g, '') // remove headings # ## ###
      .replace(/(\*\*|__)(.*?)\1/g, '$2') // remove bold **
      .replace(/(\*|_)(.*?)\1/g, '$2') // remove italics
      .replace(/`{1,3}[^`]*`{1,3}/g, '') // remove inline code
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links to text
      .replace(/^\s*[-*+]\s+/gm, '') // remove bullet marks
      .replace(/\n+/g, ' ') // join paragraphs with space
      .trim()
  }

  const handleDeleteCreation = async (id) => {
    if (!window.confirm('Delete this creation permanently?')) return
    try {
      const token = await getToken()
      const { data } = await axios.delete(`/api/user/delete-creation/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (data.success) {
        toast.success('Creation deleted')
        setCreations(creations.filter(c => c.id !== id))
        if (selectedCreation?.id === id) setSelectedCreation(null)
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  const categories = ['All', 'Personal', 'Development', 'Research', 'Job Preparation', 'Business', 'College Project']

  const fetchWorkspaceData = async () => {
    try {
      setLoading(true)
      const token = await getToken()
      const headers = { Authorization: `Bearer ${token}` }

      const [projRes, filesRes, creationsRes] = await Promise.all([
        axios.get('/api/workspace/projects', { headers }),
        axios.get('/api/workspace/files', { headers }),
        axios.get('/api/user/get-user-creations', { headers })
      ])

      if (projRes.data.success) setProjects(projRes.data.projects || [])
      if (filesRes.data.success) setFiles(filesRes.data.files || [])
      if (creationsRes.data.success) setCreations(creationsRes.data.creations || [])
    } catch (err) {
      toast.error(err.message || 'Failed to load workspace data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchWorkspaceData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleCreateProject = async (e) => {
    e.preventDefault()
    if (!newProjectName.trim()) return toast.error('Project name is required')

    try {
      const token = await getToken()
      const { data } = await axios.post('/api/workspace/projects', {
        name: newProjectName,
        description: newProjectDesc,
        category: newProjectCategory
      }, { headers: { Authorization: `Bearer ${token}` } })

      if (data.success) {
        toast.success('Project created!')
        setProjects([data.project, ...projects])
        setCreateProjectOpen(false)
        setNewProjectName('')
        setNewProjectDesc('')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleDeleteProject = async (id) => {
    if (!window.confirm('Are you sure you want to delete this project? Associated files and creations will be preserved.')) return

    try {
      const token = await getToken()
      const { data } = await axios.delete(`/api/workspace/projects/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        toast.success('Project deleted')
        setProjects(projects.filter(p => p.id !== id))
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleUploadFile = async (e) => {
    e.preventDefault()
    if (!selectedFile) return toast.error('Please choose a file to upload')

    try {
      setUploading(true)
      const token = await getToken()
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (targetProjectId) formData.append('projectId', targetProjectId)

      const { data } = await axios.post('/api/workspace/upload-file', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      if (data.success) {
        toast.success(data.message)
        setFiles([data.file, ...files])
        setUploadFileOpen(false)
        setSelectedFile(null)
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteFile = async (id) => {
    if (!window.confirm('Delete this file from your knowledge library?')) return

    try {
      const token = await getToken()
      const { data } = await axios.delete(`/api/workspace/files/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        toast.success('File deleted')
        setFiles(files.filter(f => f.id !== id))
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleToggleFavorite = async (id) => {
    try {
      const token = await getToken()
      const { data } = await axios.post('/api/workspace/creations/toggle-favorite', { id }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setCreations(creations.map(c => c.id === id ? { ...c, is_favorite: data.is_favorite } : c))
        toast.success(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleTogglePublishCreation = async (id) => {
    try {
      const token = await getToken()
      const { data } = await axios.post('/api/user/toggle-publish-creation', { id }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setCreations(creations.map(c => c.id === id ? { ...c, publish: data.publish } : c))
        if (selectedCreation && selectedCreation.id === id) {
          setSelectedCreation(prev => ({ ...prev, publish: data.publish }))
        }
        toast.success(data.message)
      } else {
        toast.error(data.message || 'Failed to update community status')
      }
    } catch (err) {
      toast.error(err.message || 'Error updating community status')
    }
  }

  const filteredProjects = projects.filter(p => {
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory
    const matchesSearch = !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()) || (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchesCat && matchesSearch
  })

  const filteredFiles = files.filter(f => {
    return !searchQuery || f.name.toLowerCase().includes(searchQuery.toLowerCase()) || f.file_type.toLowerCase().includes(searchQuery.toLowerCase())
  })

  const filteredCreations = creations.filter(c => {
    return !searchQuery || (c.title && c.title.toLowerCase().includes(searchQuery.toLowerCase())) || (c.prompt && c.prompt.toLowerCase().includes(searchQuery.toLowerCase())) || c.type.toLowerCase().includes(searchQuery.toLowerCase())
  })

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Layers className="w-4 h-4" /> Central Workspace
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            My Workspace & Knowledge Library
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Organize projects, ingest knowledge documents, and manage AI-generated creations in one place.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Upload className="w-4 h-4" />}
            onClick={() => setUploadFileOpen(true)}
          >
            Upload Document
          </Button>
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setCreateProjectOpen(true)}
          >
            New Project
          </Button>
        </div>
      </div>

      {/* Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/60 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab('projects')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'projects' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Projects ({projects.length})
          </button>
          <button
            onClick={() => setActiveTab('files')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'files' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Knowledge Files ({files.length})
          </button>
          <button
            onClick={() => setActiveTab('creations')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'creations' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Creations Library ({creations.length})
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={`Search ${activeTab}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
      </div>

      {/* TAB 1: PROJECTS */}
      {activeTab === 'projects' && (
        <div className="space-y-4">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-primary text-white shadow-2xs font-semibold'
                    : 'bg-white border border-slate-200/90 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredProjects.length === 0 ? (
            <EmptyState
              title="No projects found"
              description={searchQuery ? "No projects match your search criteria." : "Create your first project to organize documents and creations."}
              actionLabel="Create Project"
              onAction={() => setCreateProjectOpen(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProjects.map(project => (
                <Card key={project.id} className="p-5 flex flex-col justify-between hover:border-primary/40 transition-all group">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-primary border border-indigo-100">
                        {project.category}
                      </span>
                      <button
                        onClick={() => handleDeleteProject(project.id)}
                        className="text-slate-300 hover:text-rose-500 transition-colors p-1 rounded-md"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 group-hover:text-primary transition-colors">
                      {project.name}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {project.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                    <div className="flex items-center gap-3">
                      <span><strong>{project.files_count || 0}</strong> docs</span>
                      <span><strong>{project.creations_count || 0}</strong> outputs</span>
                    </div>
                    <span className="text-[11px]">
                      {new Date(project.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: KNOWLEDGE FILES */}
      {activeTab === 'files' && (
        <div className="space-y-4">
          {filteredFiles.length === 0 ? (
            <EmptyState
              title="No knowledge files uploaded"
              description="Upload PDF, DOCX, or TXT documents to ground AI questions, summarize, and extract insights."
              actionLabel="Upload First File"
              onAction={() => setUploadFileOpen(true)}
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">Document Name</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Size</th>
                      <th className="py-3 px-4">Text Ingestion</th>
                      <th className="py-3 px-4">Uploaded</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {filteredFiles.map(file => (
                      <tr key={file.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-primary shrink-0" />
                          <span className="truncate max-w-[240px] sm:max-w-xs">{file.name}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="uppercase px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                            {file.file_type}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 font-mono text-xs">
                          {(file.size_bytes / 1024).toFixed(1)} KB
                        </td>
                        <td className="py-3.5 px-4">
                          {file.extracted_text ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-medium text-xs">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {(file.extracted_text.length).toLocaleString()} chars
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">Raw file</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 text-xs">
                          {new Date(file.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1">
                          {file.extracted_text && (
                            <button
                              onClick={() => setPreviewText({ name: file.name, text: file.extracted_text })}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-100 transition-colors cursor-pointer"
                              title="Preview Extracted Text"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          )}
                          <a
                            href={file.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-100 transition-colors"
                            title="Download / View"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => handleDeleteFile(file.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete File"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CREATIONS LIBRARY */}
      {activeTab === 'creations' && (
        <div className="space-y-4">
          {filteredCreations.length === 0 ? (
            <EmptyState
              title="No creations yet"
              description="Generated articles, summaries, code, and images will automatically appear in your library."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCreations.map(creation => (
                <Card
                  key={creation.id}
                  onClick={() => setSelectedCreation(creation)}
                  className="p-5 bg-white rounded-2xl border border-slate-200/90 hover:border-primary/50 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    {/* Header: Type Badge + Favorite Button */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider ${
                          creation.type === 'article'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                            : creation.type === 'quick-code'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : creation.type === 'image'
                            ? 'bg-pink-50 text-pink-700 border border-pink-100'
                            : 'bg-blue-50 text-blue-700 border border-blue-100'
                        }`}>
                          {creation.type === 'article' && <FileText className="w-3 h-3" />}
                          {creation.type === 'quick-code' && <Code2 className="w-3 h-3" />}
                          {creation.type === 'image' && <ImageIcon className="w-3 h-3" />}
                          {creation.type !== 'article' && creation.type !== 'quick-code' && creation.type !== 'image' && <Layers className="w-3 h-3" />}
                          <span>{creation.type}</span>
                        </span>
                        {creation.type === 'image' && creation.publish && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200" title="Published to Community Showcase">
                            <Globe className="w-2.5 h-2.5" /> Community
                          </span>
                        )}
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleToggleFavorite(creation.id)
                        }}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          creation.is_favorite ? 'text-amber-500 bg-amber-50' : 'text-slate-300 hover:text-amber-500 hover:bg-slate-50'
                        }`}
                        title={creation.is_favorite ? "Remove from favorites" : "Favorite"}
                      >
                        <Star className={`w-4 h-4 ${creation.is_favorite ? 'fill-amber-400' : ''}`} />
                      </button>
                    </div>

                    {/* Title */}
                    <h4 className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors line-clamp-1" title={creation.title || creation.prompt}>
                      {creation.title || creation.prompt}
                    </h4>

                    {/* Content Area: Fixed Balanced Height (h-44) with Smooth Gradient Fade */}
                    {creation.type === 'image' ? (
                      <div className="h-44 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 relative">
                        <img
                          src={creation.content}
                          alt={creation.prompt}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="px-3 py-1 rounded-full bg-white/95 text-slate-900 text-xs font-bold shadow-md flex items-center gap-1.5">
                            <Eye className="w-3.5 h-3.5" /> View Full Image
                          </span>
                        </div>
                      </div>
                    ) : creation.type === 'quick-code' ? (
                      <div className="h-44 p-3 bg-slate-900 rounded-xl border border-slate-800 overflow-hidden relative font-mono text-[11px] text-slate-300 leading-relaxed flex flex-col justify-between">
                        <div className="flex items-center justify-between pb-2 mb-1 border-b border-slate-800/80 text-[10px] text-slate-400 shrink-0">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span>
                            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>
                            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                          </span>
                          <span className="uppercase font-bold tracking-wider text-slate-400 text-[10px]">Code Snippet</span>
                        </div>
                        <p className="line-clamp-5 text-emerald-400/90 whitespace-pre-wrap select-none font-mono">
                          {creation.content.slice(0, 350)}
                        </p>
                        {/* Smooth bottom fade */}
                        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-900 via-slate-900/90 to-transparent pointer-events-none" />
                      </div>
                    ) : (
                      <div className="h-44 p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/70 overflow-hidden relative text-xs text-slate-600 leading-relaxed group-hover:border-slate-300 transition-colors">
                        <p className="line-clamp-6 select-none font-normal text-slate-700">
                          {formatCleanSnippet(creation.content)}
                        </p>
                        {/* Smooth bottom fade so text never slices awkwardly */}
                        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent pointer-events-none" />
                      </div>
                    )}
                  </div>

                  {/* Card Footer Toolbar */}
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1 text-[11px]">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {new Date(creation.created_at).toLocaleDateString()}
                    </span>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setSelectedCreation(creation)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-indigo-700 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Read</span>
                      </button>

                      <span className="text-slate-200">|</span>

                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(creation.content)
                          toast.success('Copied content to clipboard!')
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </button>

                      <span className="text-slate-200">|</span>

                      <button
                        onClick={() => handleDeleteCreation(creation.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete creation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL: CREATE PROJECT */}
      {createProjectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Create New Project</h3>
              <button onClick={() => setCreateProjectOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Project Name</label>
                <input
                  type="text"
                  placeholder="e.g. Q4 AI Research & Benchmarks"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Category</label>
                <select
                  value={newProjectCategory}
                  onChange={(e) => setNewProjectCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  {categories.filter(c => c !== 'All').map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Description (Optional)</label>
                <textarea
                  placeholder="Briefly describe the purpose of this project..."
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setCreateProjectOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Create Project
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: UPLOAD FILE */}
      {uploadFileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Upload Knowledge Document</h3>
              <button onClick={() => setUploadFileOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadFile} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Attach to Project (Optional)</label>
                <select
                  value={targetProjectId}
                  onChange={(e) => setTargetProjectId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                >
                  <option value="">No Project (General Knowledge)</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
                  ))}
                </select>
              </div>

              <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center hover:border-primary/50 transition-colors">
                <Upload className="w-8 h-8 mx-auto text-primary mb-2" />
                <p className="text-xs font-semibold text-slate-800">Choose PDF, DOCX, or TXT file</p>
                <p className="text-[11px] text-slate-400 mt-1">Up to 15MB file size</p>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv,.json"
                  onChange={(e) => setSelectedFile(e.target.files[0])}
                  className="mt-3 text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-primary hover:file:bg-indigo-100 cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setUploadFileOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={uploading}>
                  {uploading ? 'Processing & Ingesting...' : 'Upload & Ingest'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PREVIEW EXTRACTED TEXT */}
      {previewText && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-2xl w-full max-h-[80vh] flex flex-col shadow-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{previewText.name}</h3>
                <span className="text-xs text-slate-400">Extracted Document Text for AI Ingestion</span>
              </div>
              <button onClick={() => setPreviewText(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 bg-slate-50 rounded-xl text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed border border-slate-200/70">
              {previewText.text}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: FULL CREATION CONTENT READER & EXPORTER */}
      {selectedCreation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 sm:p-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-200/80 pb-4 shrink-0">
              <div className="space-y-1.5 pr-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-indigo-50 text-primary border border-indigo-100">
                    {selectedCreation.type}
                  </span>
                  {selectedCreation.type === 'image' && (
                    selectedCreation.publish ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <Globe className="w-3 h-3" /> Live on Community
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Private Asset
                      </span>
                    )
                  )}
                  <span className="text-xs text-slate-400">
                    Created on {new Date(selectedCreation.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                  {selectedCreation.title || selectedCreation.prompt}
                </h3>
              </div>

              <button
                onClick={() => setSelectedCreation(null)}
                className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body with smooth scrolling */}
            <div className="flex-1 overflow-y-auto py-5 pr-2 space-y-4">
              {selectedCreation.type === 'image' ? (
                <div className="rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 max-h-[60vh] flex items-center justify-center">
                  <img src={selectedCreation.content} alt={selectedCreation.prompt} className="max-h-[60vh] w-auto object-contain" />
                </div>
              ) : selectedCreation.type === 'quick-code' ? (
                <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-xs font-mono text-emerald-400 overflow-x-auto whitespace-pre leading-relaxed">
                  {selectedCreation.content}
                </div>
              ) : (
                <div className="prose prose-slate max-w-none text-slate-800 text-sm leading-relaxed">
                  <MarkdownRenderer content={selectedCreation.content} />
                </div>
              )}
            </div>

            {/* Modal Footer Toolbar */}
            <div className="border-t border-slate-200/80 pt-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-500">
                {selectedCreation.type !== 'image' && (
                  <span>~{selectedCreation.content.split(/\s+/).length} words</span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => {
                    navigator.clipboard?.writeText(selectedCreation.content)
                    toast.success('Copied full content to clipboard!')
                  }}
                >
                  Copy Content
                </Button>

                {selectedCreation.type !== 'image' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => {
                      exportToPdf({
                        title: selectedCreation.title || 'Visionary Creation',
                        content: selectedCreation.content,
                        category: selectedCreation.type
                      })
                    }}
                  >
                    Export PDF
                  </Button>
                ) : (
                  <a
                    href={selectedCreation.content}
                    target="_blank"
                    rel="noopener noreferrer"
                    download="creation.png"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Image</span>
                  </a>
                )}

                {selectedCreation.type === 'image' && (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Globe className="w-3.5 h-3.5" />}
                    onClick={() => handleTogglePublishCreation(selectedCreation.id)}
                  >
                    {selectedCreation.publish ? 'Unpublish from Community' : 'Publish to Community'}
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setSelectedCreation(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Workspace
