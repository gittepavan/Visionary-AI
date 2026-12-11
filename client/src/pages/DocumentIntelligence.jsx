import React, { useEffect, useState, useRef } from 'react'
import {
  FileText,
  MessageSquare,
  Sparkles,
  Send,
  Upload,
  BookOpen,
  ArrowRight,
  GitCompare,
  ListOrdered,
  HelpCircle,
  Copy,
  Check,
  Download,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Eye,
  X,
  Search,
  Plus,
  RefreshCw,
  FileDown,
  Layers,
  FileUp
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge } from '../components/ui'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import AiFeedbackWidget from '../components/AiFeedbackWidget'
import { jsPDF } from 'jspdf'

const generatePdfReport = ({
  title = 'Document Intelligence Report',
  documentName = 'Document',
  sections = [],
  filename = 'report.pdf'
}) => {
  const doc = new jsPDF({
    unit: 'pt',
    format: 'a4',
    orientation: 'portrait'
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 40
  const maxWidth = pageWidth - margin * 2
  let y = margin

  const checkPageBreak = (neededHeight = 30) => {
    if (y + neededHeight > pageHeight - margin - 20) {
      doc.addPage()
      y = margin
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(148, 163, 184)
      doc.text('Visionary.ai • Document Intelligence Report', margin, y)
      doc.text(documentName.slice(0, 35), pageWidth - margin, y, { align: 'right' })
      y += 14
      doc.setDrawColor(226, 232, 240)
      doc.setLineWidth(0.5)
      doc.line(margin, y, pageWidth - margin, y)
      y += 18
    }
  }

  // Brand Header
  doc.setFillColor(79, 70, 229)
  doc.rect(margin, y, 4, 26, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(15, 23, 42)
  doc.text('Visionary.ai', margin + 12, y + 13)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(100, 116, 139)
  doc.text('Autonomous Multi-Modal AI Document Intelligence', margin + 12, y + 24)
  y += 40

  // Document Title & Metadata Box
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(margin, y, maxWidth, 44, 6, 6, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(30, 41, 59)
  doc.text(title.slice(0, 75), margin + 12, y + 17)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(100, 116, 139)
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
  doc.text(`Source Document: ${documentName}   •   Generated: ${dateStr}`, margin + 12, y + 32)
  y += 56

  // Render sections
  sections.forEach((sec) => {
    checkPageBreak(40)

    if (sec.role === 'user') {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(79, 70, 229)
      doc.text('USER QUESTION:', margin, y)
      y += 13

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(15, 23, 42)
      const qLines = doc.splitTextToSize(sec.content, maxWidth - 8)
      checkPageBreak(qLines.length * 15 + 10)
      doc.text(qLines, margin + 4, y)
      y += qLines.length * 15 + 12

      doc.setDrawColor(241, 245, 249)
      doc.line(margin, y, pageWidth - margin, y)
      y += 14
    } else {
      if (sec.title) {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9)
        doc.setTextColor(5, 150, 105)
        doc.text(sec.title.toUpperCase(), margin, y)
        y += 13
      }

      // Process content lines
      const cleanContent = (sec.content || '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')

      const paragraphs = cleanContent.split('\n')
      paragraphs.forEach((p) => {
        const trimmed = p.trim()
        if (!trimmed) {
          y += 5
          return
        }

        const isBullet = trimmed.startsWith('*') || trimmed.startsWith('-') || trimmed.startsWith('•')
        const lineText = isBullet ? '• ' + trimmed.replace(/^[*\-•]\s*/, '') : trimmed
        const indent = isBullet ? 12 : 0

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9.5)
        doc.setTextColor(51, 65, 85)

        const wrapped = doc.splitTextToSize(lineText, maxWidth - indent)
        checkPageBreak(wrapped.length * 14 + 6)
        doc.text(wrapped, margin + indent, y)
        y += wrapped.length * 14 + 4
      })

      // Citations
      if (sec.sources && sec.sources.length > 0) {
        y += 6
        checkPageBreak(30)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.setTextColor(100, 116, 139)
        doc.text(`GROUNDED SOURCE CITATIONS (${sec.sources.length}):`, margin, y)
        y += 10

        sec.sources.forEach((src, sIdx) => {
          doc.setFillColor(248, 250, 252)
          doc.setDrawColor(226, 232, 240)
          const pageLabel = src.pageNumber ? `Page ${src.pageNumber}` : `Section ${src.section}`
          const simLabel = typeof src.similarity === 'number' ? ` • ${Math.round(src.similarity * 100)}% match` : ''
          const citeHeader = `${src.documentName || documentName} • Excerpt #${sIdx + 1} (${pageLabel}${simLabel})`
          const snippetText = `"${src.snippet}"`
          const wrappedSnippet = doc.splitTextToSize(snippetText, maxWidth - 16)
          const boxHeight = wrappedSnippet.length * 11 + 18

          checkPageBreak(boxHeight + 6)
          doc.roundedRect(margin, y, maxWidth, boxHeight, 4, 4, 'FD')

          doc.setFont('helvetica', 'bold')
          doc.setFontSize(7.5)
          doc.setTextColor(79, 70, 229)
          doc.text(citeHeader, margin + 8, y + 10)

          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7.5)
          doc.setTextColor(71, 85, 105)
          doc.text(wrappedSnippet, margin + 8, y + 21)

          y += boxHeight + 6
        })
      }

      y += 14
      doc.setDrawColor(226, 232, 240)
      doc.line(margin, y, pageWidth - margin, y)
      y += 18
    }
  })

  // Footers with page numbering
  const totalPages = doc.internal.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(148, 163, 184)
    doc.text(
      `Generated by Visionary.ai • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 20,
      { align: 'center' }
    )
  }

  try {
    const pdfBlob = doc.output('blob')
    const blobUrl = URL.createObjectURL(pdfBlob)
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    
    setTimeout(() => {
      try {
        document.body.removeChild(link)
        URL.revokeObjectURL(blobUrl)
      } catch {
        // ignore cleanup error if link was already removed
      }
    }, 1500)
  } catch (err) {
    console.warn('Blob download failed in DocumentIntelligence, falling back to doc.save:', err)
    doc.save(filename)
  }
}

const FormattedMarkdown = MarkdownRenderer

const DocumentIntelligence = () => {
  const { getToken } = useAuth()
  const fileInputRef = useRef(null)

  const [documents, setDocuments] = useState([])
  const [selectedDocId, setSelectedDocId] = useState(null)
  const [activeMode, setActiveMode] = useState('chat') // 'chat' | 'summarize' | 'compare' | 'insights'
  const [searchQuery, setSearchQuery] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

  // Chat states
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [conversationId, setConversationId] = useState(null)
  const [isAsking, setIsAsking] = useState(false)

  // Compare states
  const [compareDocId1, setCompareDocId1] = useState('')
  const [compareDocId2, setCompareDocId2] = useState('')
  const [compareResult, setCompareResult] = useState(null)
  const [isComparing, setIsComparing] = useState(false)

  // Insights states
  const [insightType, setInsightType] = useState('keypoints')
  const [insightResult, setInsightResult] = useState(null)
  const [isExtracting, setIsExtracting] = useState(false)

  // Summarize states
  const [summaryResult, setSummaryResult] = useState(null)
  const [summaryLength, setSummaryLength] = useState('medium')
  const [isSummarizing, setIsSummarizing] = useState(false)

  const fetchDocuments = async (autoSelectId = null) => {
    try {
      const token = await getToken()
      const { data } = await axios.get('/api/workspace/files', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (data.success) {
        const filesList = data.files || []
        setDocuments(filesList)
        if (autoSelectId) {
          setSelectedDocId(autoSelectId)
          loadConversation(autoSelectId)
        } else if (filesList.length > 0 && !selectedDocId) {
          setSelectedDocId(filesList[0].id)
          loadConversation(filesList[0].id)
        }
      }
    } catch (err) {
      console.error('fetchDocuments error:', err)
    }
  }

  const loadConversation = async (fileId) => {
    try {
      const token = await getToken()
      const { data } = await axios.get(`/api/documents/conversations/${fileId}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (data.success) {
        setConversationId(data.conversation?.id || null)
        setMessages(data.messages || [])
      }
    } catch (err) {
      console.error('loadConversation error:', err)
    }
  }

  useEffect(() => {
    fetchDocuments()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSelectDoc = (id) => {
    setSelectedDocId(id)
    loadConversation(id)
    setCompareResult(null)
    setInsightResult(null)
    setSummaryResult(null)
  }

  // File Upload Handler (Direct from Document Intelligence)
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setIsUploading(true)
      const token = await getToken()
      const formData = new FormData()
      formData.append('file', file)

      const { data } = await axios.post('/api/workspace/upload-file', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      if (data.success) {
        toast.success(data.message || 'Document uploaded and text extracted!')
        await fetchDocuments(data.file.id)
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message || 'File upload failed')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // Delete Document
  const handleDeleteDoc = async (e, id) => {
    e.stopPropagation()
    if (!window.confirm('Are you sure you want to delete this document from your library?')) return

    try {
      const token = await getToken()
      const { data } = await axios.delete(`/api/workspace/files/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        toast.success('Document deleted')
        const updated = documents.filter(d => d.id !== id)
        setDocuments(updated)
        if (selectedDocId === id) {
          if (updated.length > 0) {
            setSelectedDocId(updated[0].id)
            loadConversation(updated[0].id)
          } else {
            setSelectedDocId(null)
            setMessages([])
            setConversationId(null)
          }
        }
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  // Clear Conversation
  const handleClearChat = async () => {
    if (!selectedDocId) return
    if (!window.confirm('Clear all conversation history for this document?')) return

    try {
      const token = await getToken()
      const { data } = await axios.delete(`/api/documents/conversations/${selectedDocId}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setMessages([])
        setConversationId(null)
        toast.success('Chat history cleared')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  // Export Chat
  const handleExportChat = () => {
    if (!messages.length) return toast.error('No conversation to export')
    const activeDoc = documents.find(d => d.id === selectedDocId)
    const title = `# Visionary.ai Document Q&A: ${activeDoc?.name || 'Document'}\nDate: ${new Date().toLocaleString()}\n\n---\n\n`
    const body = messages.map(m => {
      let text = `### ${m.role === 'user' ? 'User Question' : 'Visionary.ai Grounded Answer'}\n${m.content}\n`
      if (m.sources && m.sources.length) {
        text += `\n**Source Citations:**\n`
        m.sources.forEach((s, idx) => {
          const loc = s.pageNumber ? `Page ${s.pageNumber}` : `Section ${s.section}`
          const sim = typeof s.similarity === 'number' ? ` (${Math.round(s.similarity * 100)}% match)` : ''
          text += `- ${s.documentName || activeDoc?.name || 'Document'} • Excerpt #${idx + 1} [${loc}]${sim}: "${s.snippet}"\n`
        })
      }
      return text + '\n---\n'
    }).join('\n')

    const blob = new Blob([title + body], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `qa-${activeDoc?.name?.replace(/\.[^/.]+$/, '') || 'document'}.md`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Conversation exported as Markdown!')
  }

  // Download Full Chat as PDF
  const handleDownloadChatPDF = () => {
    if (!messages.length) return toast.error('No conversation to download')
    const activeDoc = documents.find(d => d.id === selectedDocId)
    generatePdfReport({
      title: `Document Q&A Report: ${activeDoc?.name || 'Document'}`,
      documentName: activeDoc?.name || 'Document',
      sections: messages.map(m => ({
        role: m.role,
        title: m.role === 'user' ? 'Question' : 'Grounded AI Analysis',
        content: m.content,
        sources: m.sources || []
      })),
      filename: `qa-report-${activeDoc?.name?.replace(/\.[^/.]+$/, '') || 'document'}.pdf`
    })
    toast.success('Document Q&A report downloaded as PDF!')
  }

  // Download Single Answer as PDF
  const handleDownloadSingleAnswerPDF = (assistantMsg) => {
    const activeDoc = documents.find(d => d.id === selectedDocId)
    const msgIndex = messages.indexOf(assistantMsg)
    const lastUserMsg = messages
      .slice(0, msgIndex)
      .reverse()
      .find(m => m.role === 'user')

    const sections = []
    if (lastUserMsg) {
      sections.push({
        role: 'user',
        title: 'Question',
        content: lastUserMsg.content
      })
    }
    sections.push({
      role: 'assistant',
      title: 'Grounded AI Analysis',
      content: assistantMsg.content,
      sources: assistantMsg.sources || []
    })

    generatePdfReport({
      title: `Grounded AI Analysis: ${activeDoc?.name || 'Document'}`,
      documentName: activeDoc?.name || 'Document',
      sections,
      filename: `analysis-${activeDoc?.name?.replace(/\.[^/.]+$/, '') || 'document'}.pdf`
    })
    toast.success('Grounded analysis downloaded as PDF!')
  }

  // Send Question in Chat
  const handleSendQuestion = async (e, directText = null) => {
    e?.preventDefault()
    if (!selectedDocId) return toast.error('Please select or upload a document first')
    const queryToSend = directText || question.trim()
    if (!queryToSend) return

    setQuestion('')
    setMessages(prev => [...prev, { role: 'user', content: queryToSend, created_at: new Date() }])

    try {
      setIsAsking(true)
      const token = await getToken()
      const { data } = await axios.post('/api/documents/chat', {
        fileId: selectedDocId,
        question: queryToSend,
        conversationId
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setConversationId(data.conversationId)
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.answer,
          sources: data.sources || [],
          ragContext: data.ragContext || null,
          created_at: new Date()
        }])
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsAsking(false)
    }
  }

  // Summarize Handler
  const handleSummarize = async () => {
    if (!selectedDocId) return toast.error('Please select a document')

    try {
      setIsSummarizing(true)
      const token = await getToken()
      const { data } = await axios.post('/api/documents/summarize', {
        fileIds: [selectedDocId],
        length: summaryLength,
        format: 'structured'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setSummaryResult(data.summary)
        toast.success('Document summary generated and saved to Workspace!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsSummarizing(false)
    }
  }

  // Compare Handler
  const handleCompare = async () => {
    if (!compareDocId1 || !compareDocId2) return toast.error('Please select two documents to compare')
    if (compareDocId1 === compareDocId2) return toast.error('Please select two different documents')

    try {
      setIsComparing(true)
      const token = await getToken()
      const { data } = await axios.post('/api/documents/compare', {
        fileId1: compareDocId1,
        fileId2: compareDocId2
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setCompareResult(data.comparison)
        toast.success('Comparative analysis generated and saved to Workspace!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsComparing(false)
    }
  }

  // Insights Handler
  const handleExtractInsights = async () => {
    if (!selectedDocId) return toast.error('Please select a document')

    try {
      setIsExtracting(true)
      const token = await getToken()
      const { data } = await axios.post('/api/documents/extract-insights', {
        fileId: selectedDocId,
        insightType
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setInsightResult(data.result)
        toast.success('Targeted insights extracted!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsExtracting(false)
    }
  }

  const activeDoc = documents.find(d => d.id === selectedDocId)
  const filteredDocs = documents.filter(d =>
    d.name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-slate-50/50">
      {/* HIDDEN FILE INPUT */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".pdf,.docx,.txt,.md,.json,.csv"
        className="hidden"
      />

      {/* LEFT SIDEBAR: Document Collection & Upload */}
      <div className="w-full lg:w-80 bg-white border-r border-slate-200/90 flex flex-col h-auto lg:h-full shrink-0">
        <div className="p-4 border-b border-slate-200/80">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" /> Document Library
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {documents.length}
            </span>
          </div>

          {/* Direct Upload Button */}
          <div className="mt-3">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-primary text-white text-xs font-semibold rounded-xl hover:bg-primary/90 transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Processing Document...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Document</span>
                </>
              )}
            </button>
          </div>

          {/* Search Documents */}
          {documents.length > 0 && (
            <div className="relative mt-2.5">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search documents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary/20"
              />
            </div>
          )}
        </div>

        {/* Document list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {documents.length === 0 ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="text-center py-8 px-4 bg-slate-50/70 border-2 border-dashed border-slate-200 hover:border-primary/50 hover:bg-indigo-50/30 rounded-2xl cursor-pointer transition-all group"
            >
              <FileUp className="w-8 h-8 mx-auto mb-2 text-slate-400 group-hover:text-primary transition-all" />
              <p className="text-xs font-bold text-slate-700">No documents uploaded</p>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                Click to upload a PDF, DOCX, or TXT file to begin grounded AI analysis.
              </p>
              <div className="mt-3">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  <Upload className="w-3.5 h-3.5" /> Select File
                </span>
              </div>
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              No documents matching "{searchQuery}"
            </div>
          ) : (
            filteredDocs.map(doc => {
              const isSelected = doc.id === selectedDocId
              return (
                <div
                  key={doc.id}
                  onClick={() => handleSelectDoc(doc.id)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all group relative ${
                    isSelected
                      ? 'bg-indigo-50/80 border-indigo-200 shadow-2xs'
                      : 'bg-white border-slate-200/80 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 pr-6">
                    <span className="font-semibold text-xs text-slate-900 truncate" title={doc.name}>
                      {doc.name}
                    </span>
                    <span className="uppercase text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                      {doc.file_type}
                    </span>
                  </div>

                  <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-400 mt-2">
                    <span>{((doc.size_bytes || 0) / 1024).toFixed(1)} KB</span>
                    {doc.page_count ? (
                      <>
                        <span>•</span>
                        <span>{doc.page_count} {doc.page_count === 1 ? 'pg' : 'pgs'}</span>
                      </>
                    ) : null}
                    <span>•</span>
                    <span className={doc.chunk_count > 0 ? 'text-emerald-600 font-medium' : doc.extracted_text ? 'text-indigo-600 font-medium' : 'text-amber-500 font-medium'}>
                      {doc.chunk_count > 0 ? `RAG Indexed (${doc.chunk_count})` : doc.extracted_text ? 'Extracted ✓' : 'No text'}
                    </span>
                  </div>

                  {/* Delete Document Button */}
                  <button
                    onClick={(e) => handleDeleteDoc(e, doc.id)}
                    title="Delete document"
                    className="absolute right-2 top-2 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* RIGHT MAIN PANEL: Document Intelligence Tools */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Tool Mode Bar */}
        <div className="px-5 py-3 bg-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveMode('chat')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMode === 'chat' ? 'bg-primary text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Q&A Chat
            </button>
            <button
              onClick={() => setActiveMode('summarize')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMode === 'summarize' ? 'bg-primary text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Summary
            </button>
            <button
              onClick={() => setActiveMode('compare')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMode === 'compare' ? 'bg-primary text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" /> Compare Docs
            </button>
            <button
              onClick={() => setActiveMode('insights')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeMode === 'insights' ? 'bg-primary text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Key Insights
            </button>
          </div>

          {activeDoc ? (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 font-medium bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                <span className="text-slate-400">Active:</span>
                <strong className="text-slate-800 truncate max-w-[180px]">{activeDoc.name}</strong>
              </div>
              <button
                onClick={() => setShowPreview(true)}
                title="View extracted text preview"
                className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-all cursor-pointer font-medium"
              >
                <Eye className="w-3.5 h-3.5 text-primary" /> View Text
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400 italic">No document selected</span>
          )}
        </div>

        {/* WORKSPACE BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* EMPTY OVERVIEW IF NO DOCUMENTS EXIST */}
          {documents.length === 0 ? (
            <div className="max-w-md mx-auto my-12 text-center p-8 bg-white border border-slate-200/90 rounded-3xl shadow-sm space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary shadow-xs">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Document Intelligence</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Upload a PDF, Word, or text file to ask questions, generate summaries, and find answers in seconds.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-center">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => fileInputRef.current?.click()}
                  leftIcon={<Upload className="w-4 h-4" />}
                >
                  Upload Document
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* MODE 1: DOCUMENT CHAT */}
              {activeMode === 'chat' && (
                <div className="flex flex-col h-full max-w-4xl mx-auto space-y-4">
                  {/* Chat Controls Bar */}
                  <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700">Document Chat Session</span>
                      {messages.length > 0 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {messages.length} messages
                        </span>
                      )}
                    </div>
                    {messages.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleDownloadChatPDF}
                          className="flex items-center gap-1.5 px-3 py-1 text-xs text-white bg-primary hover:bg-primary/90 rounded-lg transition-all cursor-pointer font-semibold shadow-xs"
                        >
                          <FileDown className="w-3.5 h-3.5" /> Download PDF
                        </button>
                        <button
                          onClick={handleExportChat}
                          className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all cursor-pointer font-medium"
                        >
                          <Download className="w-3.5 h-3.5" /> Export Markdown
                        </button>
                        <button
                          onClick={handleClearChat}
                          className="flex items-center gap-1 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer font-medium"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Clear History
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Suggested Questions */}
                  {messages.length === 0 && (
                    <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                        Suggested Questions Grounded in this Document
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {[
                          "What is the main topic and executive thesis of this document?",
                          "List all actionable recommendations or next steps.",
                          "Extract all critical dates, milestones, and deadlines.",
                          "What are the major limitations or risks mentioned?"
                        ].map((sug, i) => (
                          <button
                            key={i}
                            onClick={() => handleSendQuestion(null, sug)}
                            className="text-xs text-left px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 hover:bg-indigo-50 hover:border-indigo-200 hover:text-primary transition-all text-slate-700 cursor-pointer flex items-center gap-1.5 group"
                          >
                            <span>{sug}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-primary transition-all" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Message History */}
                  <div className="flex-1 space-y-6">
                    {messages.map((msg, index) => (
                      <div key={index} className="w-full">
                        {msg.role === 'user' ? (
                          <div className="flex flex-col items-end mb-3">
                            <span className="text-[11px] font-semibold text-slate-400 mb-1 mr-1">You</span>
                            <div className="max-w-[80%] rounded-2xl px-4 py-2.5 bg-primary text-white text-sm font-medium leading-relaxed shadow-xs rounded-br-xs">
                              {msg.content}
                            </div>
                          </div>
                        ) : (() => {
                          const ragMeta = msg.ragContext || (msg.rag_metadata && Object.keys(msg.rag_metadata).length > 0 ? msg.rag_metadata : null)
                          const isNoContext = ragMeta && ragMeta.hasRelevantContext === false

                          return (
                          <div className="flex flex-col items-start w-full">
                            <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
                              {/* Assistant Header */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                                <div className="flex items-center gap-2">
                                  <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shadow-2xs ${
                                    isNoContext
                                      ? 'bg-amber-50 border-amber-200 text-amber-600'
                                      : 'bg-indigo-50 border-indigo-100 text-primary'
                                  }`}>
                                    {isNoContext ? <AlertCircle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                                  </div>
                                  <div>
                                    <span className="text-xs font-bold text-slate-900 block">Visionary.ai Grounded Analysis</span>
                                    {ragMeta ? (
                                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                                        ragMeta.hasRelevantContext ? 'text-emerald-600' : 'text-amber-600'
                                      }`}>
                                        {ragMeta.hasRelevantContext ? (
                                          <>
                                            <CheckCircle2 className="w-3 h-3" />
                                            <span>
                                              Relevant Context Found • Top {Math.round((ragMeta.topSimilarity || 0) * 100)}% match ({ragMeta.chunksRetrieved ?? msg.sources?.length ?? 0} chunks)
                                            </span>
                                          </>
                                        ) : (
                                          <>
                                            <AlertCircle className="w-3 h-3" />
                                            <span>
                                              Low Relevance ({Math.round((ragMeta.topSimilarity || 0) * 100)}% &lt; {Math.round((ragMeta.threshold || 0.56) * 100)}% threshold) — No matching context
                                            </span>
                                          </>
                                        )}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-emerald-600 font-medium">Verified from {activeDoc?.name || 'Document'}</span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleDownloadSingleAnswerPDF(msg)}
                                    title="Download this answer as PDF"
                                    className="text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 transition-all flex items-center gap-1 cursor-pointer font-medium"
                                  >
                                    <FileDown className="w-3.5 h-3.5" /> Download PDF
                                  </button>
                                  <button
                                    onClick={() => {
                                      navigator.clipboard?.writeText(msg.content)
                                      toast.success('Response copied to clipboard!')
                                    }}
                                    className="text-xs text-slate-400 hover:text-slate-700 hover:bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60 transition-all flex items-center gap-1 cursor-pointer font-medium"
                                  >
                                    <Copy className="w-3.5 h-3.5" /> Copy
                                  </button>
                                </div>
                              </div>

                              {/* Formatted Markdown Body */}
                              <FormattedMarkdown content={msg.content} />

                              {/* Source Citations */}
                              {msg.sources && msg.sources.length > 0 ? (
                                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 text-slate-600">
                                    <div className="flex items-center gap-1.5">
                                      <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        Grounded Source Citations ({msg.sources.length})
                                      </span>
                                    </div>
                                    {ragMeta?.retrievalMethod && (
                                      <span className="text-[10px] font-mono text-slate-400">
                                        {ragMeta.retrievalMethod}
                                      </span>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-1 gap-2">
                                    {msg.sources.map((src, sIdx) => (
                                      <div
                                        key={sIdx}
                                        className="text-xs p-3 bg-slate-50/80 rounded-xl border border-slate-200/70 text-slate-700 leading-relaxed font-sans"
                                      >
                                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5 text-[11px]">
                                          <Badge variant="primary" size="sm">Excerpt #{sIdx + 1}</Badge>
                                          <span className="font-semibold text-slate-700 truncate max-w-[220px]">
                                            {src.documentName || activeDoc?.name || 'Document'}
                                          </span>
                                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-medium text-[10px]">
                                            {src.pageNumber ? `Page ${src.pageNumber}` : `Section ${src.section}`}
                                          </span>
                                          {typeof src.similarity === 'number' && (
                                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[10px]">
                                              {Math.round(src.similarity * 100)}% similarity
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-slate-600 text-[11px] italic">"{src.snippet}"</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ) : isNoContext ? (
                                <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-amber-700 bg-amber-50/70 px-3 py-2 rounded-xl border border-amber-200/60">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>No document excerpts met the semantic relevance threshold — unrelated content was excluded from evidence.</span>
                                </div>
                              ) : null}

                              <AiFeedbackWidget
                                module="rag_document_chat"
                                responseId={msg.id ? `doc_msg:${msg.id}` : `doc:${activeDoc?.id || '0'}:idx:${index}`}
                                metadata={{
                                  hasRelevantContext: ragMeta?.hasRelevantContext,
                                  chunksRetrieved: ragMeta?.chunksRetrieved ?? msg.sources?.length ?? 0,
                                  topSimilarity: ragMeta?.topSimilarity,
                                }}
                                evaluationPayload={{
                                  prompt: messages[index - 1]?.role === 'user' ? messages[index - 1].content : '',
                                  responseText: msg.content,
                                  context: {
                                    hasRelevantContext: ragMeta?.hasRelevantContext,
                                    chunksRetrieved: ragMeta?.chunksRetrieved ?? msg.sources?.length ?? 0,
                                    topSimilarity: ragMeta?.topSimilarity,
                                  },
                                }}
                              />
                            </div>
                          </div>
                          )
                        })()}
                      </div>
                    ))}
                    {isAsking && (
                      <div className="flex items-center gap-2.5 text-xs text-slate-600 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs max-w-md">
                        <Sparkles className="w-4 h-4 animate-spin text-primary shrink-0" />
                        <span>Embedding query &amp; retrieving relevant document context...</span>
                      </div>
                    )}
                  </div>

                  {/* Input Box */}
                  <form onSubmit={handleSendQuestion} className="relative pt-2">
                    <input
                      type="text"
                      placeholder={activeDoc ? `Ask questions grounded in "${activeDoc.name}"...` : "Select or upload a document to ask questions..."}
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      disabled={!activeDoc || isAsking}
                      className="w-full pl-4 pr-12 py-3 bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={!question.trim() || isAsking}
                      className="absolute right-2 top-4 p-2 rounded-xl bg-primary text-white hover:bg-primary/90 transition-all disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}

              {/* MODE 2: SUMMARIZER */}
              {activeMode === 'summarize' && (
                <div className="max-w-3xl mx-auto space-y-4">
                  <Card className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">Document Executive Summarizer</h3>
                        <p className="text-xs text-slate-500">Synthesizes key findings into structured executive takeaways.</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={summaryLength}
                          onChange={(e) => setSummaryLength(e.target.value)}
                          className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-white font-medium"
                        >
                          <option value="short">Short Brief (1 page)</option>
                          <option value="medium">Medium Executive (2 pages)</option>
                          <option value="comprehensive">Comprehensive Deep-Dive</option>
                        </select>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={handleSummarize}
                          disabled={isSummarizing || !selectedDocId}
                        >
                          {isSummarizing ? 'Generating Summary...' : 'Generate Summary'}
                        </Button>
                      </div>
                    </div>

                    {summaryResult && (
                      <div className="pt-4 border-t border-slate-100 space-y-4">
                        <div className="p-5 sm:p-6 bg-slate-50/70 rounded-2xl border border-slate-200/90 shadow-2xs">
                          <FormattedMarkdown content={summaryResult} />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={<FileDown className="w-3.5 h-3.5" />}
                            onClick={() => {
                              generatePdfReport({
                                title: `Executive Summary: ${activeDoc?.name || 'Document'}`,
                                documentName: activeDoc?.name || 'Document',
                                sections: [{ title: 'Executive Summary Takeaways', content: summaryResult }],
                                filename: `summary-${activeDoc?.name?.replace(/\.[^/.]+$/, '') || 'document'}.pdf`
                              })
                              toast.success('Summary downloaded as PDF!')
                            }}
                          >
                            Download PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<Copy className="w-3.5 h-3.5" />}
                            onClick={() => {
                              navigator.clipboard?.writeText(summaryResult)
                              toast.success('Summary copied to clipboard!')
                            }}
                          >
                            Copy Summary
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<Download className="w-3.5 h-3.5" />}
                            onClick={() => {
                              const blob = new Blob([summaryResult], { type: 'text/markdown' })
                              const url = URL.createObjectURL(blob)
                              const a = document.createElement('a')
                              a.href = url
                              a.download = `summary-${activeDoc?.name || 'document'}.md`
                              a.click()
                              URL.revokeObjectURL(url)
                            }}
                          >
                            Export Markdown
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* MODE 3: COMPARE 2 DOCS */}
              {activeMode === 'compare' && (
                <div className="max-w-4xl mx-auto space-y-4">
                  <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">Compare Two Documents</h3>
                        <p className="text-xs text-slate-500">Performs side-by-side gap analysis, identifying discrepancies and common themes.</p>
                      </div>
                      {documents.length < 2 && (
                        <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                          Upload 2+ documents to compare
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-1">Document 1 (Base)</label>
                        <select
                          value={compareDocId1}
                          onChange={(e) => setCompareDocId1(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                        >
                          <option value="">Select document 1...</option>
                          {documents.map(d => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-1">Document 2 (Target)</label>
                        <select
                          value={compareDocId2}
                          onChange={(e) => setCompareDocId2(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                        >
                          <option value="">Select document 2...</option>
                          {documents.map(d => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="primary"
                      onClick={handleCompare}
                      disabled={isComparing || !compareDocId1 || !compareDocId2}
                    >
                      {isComparing ? 'Comparing Documents...' : 'Run Comparative Analysis'}
                    </Button>

                    {compareResult && (
                      <div className="pt-4 border-t border-slate-100 space-y-4">
                        <div className="p-5 sm:p-6 bg-slate-50/70 rounded-2xl border border-slate-200/90 shadow-2xs">
                          <FormattedMarkdown content={compareResult} />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={<FileDown className="w-3.5 h-3.5" />}
                            onClick={() => {
                              const d1 = documents.find(d => d.id === compareDocId1)?.name || 'Doc 1'
                              const d2 = documents.find(d => d.id === compareDocId2)?.name || 'Doc 2'
                              generatePdfReport({
                                title: `Comparative Gap Analysis: ${d1} vs ${d2}`,
                                documentName: `${d1} & ${d2}`,
                                sections: [{ title: 'Comparative Gap Analysis & Findings', content: compareResult }],
                                filename: `comparison-${d1}-vs-${d2}.pdf`
                              })
                              toast.success('Comparison downloaded as PDF!')
                            }}
                          >
                            Download PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<Copy className="w-3.5 h-3.5" />}
                            onClick={() => {
                              navigator.clipboard?.writeText(compareResult)
                              toast.success('Comparison copied to clipboard!')
                            }}
                          >
                            Copy Comparison
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* MODE 4: INSIGHTS & EXTRACTION */}
              {activeMode === 'insights' && (
                <div className="max-w-3xl mx-auto space-y-4">
                  <Card className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">Structured Insights Extraction</h3>
                        <p className="text-xs text-slate-500">Extract targeted dates, checklists, key takeaways, or FAQs.</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={insightType}
                          onChange={(e) => setInsightType(e.target.value)}
                          className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-white font-semibold"
                        >
                          <option value="keypoints">Top Key Points</option>
                          <option value="dates_deadlines">Dates & Deadlines</option>
                          <option value="action_items">Actionable Checklist</option>
                          <option value="faq">Document FAQ</option>
                        </select>

                        <Button
                          size="sm"
                          variant="primary"
                          onClick={handleExtractInsights}
                          disabled={isExtracting || !selectedDocId}
                        >
                          {isExtracting ? 'Extracting...' : 'Extract'}
                        </Button>
                      </div>
                    </div>

                    {insightResult && (
                      <div className="pt-4 border-t border-slate-100 space-y-4">
                        <div className="p-5 sm:p-6 bg-slate-50/70 rounded-2xl border border-slate-200/90 shadow-2xs">
                          <FormattedMarkdown content={insightResult} />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={<FileDown className="w-3.5 h-3.5" />}
                            onClick={() => {
                              generatePdfReport({
                                title: `Document Insights: ${insightType.toUpperCase()} - ${activeDoc?.name || 'Document'}`,
                                documentName: activeDoc?.name || 'Document',
                                sections: [{ title: `Extracted ${insightType.replace('_', ' ').toUpperCase()}`, content: insightResult }],
                                filename: `insights-${insightType}-${activeDoc?.name?.replace(/\.[^/.]+$/, '') || 'document'}.pdf`
                              })
                              toast.success('Insights downloaded as PDF!')
                            }}
                          >
                            Download PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<Copy className="w-3.5 h-3.5" />}
                            onClick={() => {
                              navigator.clipboard?.writeText(insightResult)
                              toast.success('Insights copied to clipboard!')
                            }}
                          >
                            Copy Insights
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* DOCUMENT PREVIEW MODAL */}
      {showPreview && activeDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[80vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  {activeDoc.name}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Extracted Raw Text • {activeDoc.extracted_text?.length || 0} characters
                </p>
              </div>
              <button
                onClick={() => setShowPreview(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
              <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono leading-relaxed bg-white p-4 rounded-xl border border-slate-200">
                {activeDoc.extracted_text || 'No text extracted for this document.'}
              </pre>
            </div>

            <div className="p-3 border-t border-slate-200 bg-white flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Type: <strong className="uppercase">{activeDoc.file_type}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => {
                    navigator.clipboard?.writeText(activeDoc.extracted_text || '')
                    toast.success('Document text copied!')
                  }}
                >
                  Copy Text
                </Button>
                <Button size="sm" variant="primary" onClick={() => setShowPreview(false)}>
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

export default DocumentIntelligence
