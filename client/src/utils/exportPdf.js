import { jsPDF } from 'jspdf'
import toast from 'react-hot-toast'

const cleanForPdf = (str) => {
  if (!str) return ''
  return str
    .replace(/[\u2018\u2019]/g, "'") // smart single quotes
    .replace(/[\u201C\u201D]/g, '"') // smart double quotes
    .replace(/[\u2013\u2014]/g, '-') // en/em dashes
    .replace(/\u2026/g, '...') // ellipsis
    .replace(/\u00A0/g, ' ') // non-breaking space
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width spaces
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, ' ') // strip unsupported non-latin1 glyphs
}

/**
 * Universal PDF Exporter for Visionary.ai
 * Generates and downloads a clean, multi-page vector PDF report directly in the browser.
 * 
 * Supports both signatures:
 * 1. exportToPdf({ title, content, category, filename })
 * 2. exportToPdf(content, title, category)
 */
export const exportToPdf = (arg1, arg2, arg3) => {
  let content = ''
  let title = 'Visionary.ai Generated Document'
  let category = 'Report'
  let customFilename = null

  // Support both object arguments and positional arguments
  if (typeof arg1 === 'object' && arg1 !== null) {
    content = arg1.content || ''
    title = arg1.title || arg1.topic || title
    category = arg1.category || category
    customFilename = arg1.filename || null
  } else if (typeof arg1 === 'string') {
    content = arg1
    if (typeof arg2 === 'string') title = arg2
    if (typeof arg3 === 'string') category = arg3
  }

  if (!content || !content.trim()) {
    toast.error('No content available to export as PDF')
    return
  }

  try {
    content = cleanForPdf(content)
    title = cleanForPdf(title)

    // If title is generic, try to extract first heading from content
    if (title === 'Visionary.ai Generated Document' || title === 'Visionary AI Document' || !title.trim()) {
      const firstLine = content.split('\n').find(l => l.trim().length > 0) || ''
      const headingMatch = firstLine.match(/^#+\s*(.+)$/)
      if (headingMatch && headingMatch[1]) {
        title = headingMatch[1].trim()
      } else if (firstLine && firstLine.length < 90) {
        title = firstLine.replace(/[\*#_]/g, '').trim()
      }
    }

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

    const checkPageBreak = (neededHeight = 24) => {
      if (y + neededHeight > pageHeight - margin - 25) {
        doc.addPage()
        y = margin

        // Running top header on subsequent pages
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(148, 163, 184) // Slate-400
        doc.text('Visionary.ai Intelligence Platform', margin, y)
        doc.text(title.slice(0, 45), pageWidth - margin, y, { align: 'right' })
        y += 12
        doc.setDrawColor(226, 232, 240)
        doc.setLineWidth(0.5)
        doc.line(margin, y, pageWidth - margin, y)
        y += 18
      }
    }

    // Top Brand Accent
    doc.setFillColor(79, 70, 229) // Indigo-600
    doc.rect(margin, y, 4, 26, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.setTextColor(15, 23, 42) // Slate-900
    doc.text('Visionary.ai', margin + 12, y + 13)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(100, 116, 139) // Slate-500
    doc.text(`Autonomous AI Platform  •  ${category.toUpperCase()}`, margin + 12, y + 24)
    y += 38

    // Title & Metadata Box
    doc.setFillColor(248, 250, 252) // Slate-50
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(1)

    const titleLines = doc.splitTextToSize(title, maxWidth - 24)
    const headerBoxHeight = titleLines.length * 15 + 30
    doc.roundedRect(margin, y, maxWidth, headerBoxHeight, 6, 6, 'FD')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(15, 23, 42)
    doc.text(titleLines, margin + 12, y + 17)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    const dateStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
    doc.text(`Category: ${category}   •   Generated: ${dateStr}`, margin + 12, y + headerBoxHeight - 11)
    y += headerBoxHeight + 16

    // Content Parsing
    const lines = content.split('\n')
    let inCodeBlock = false
    let codeBlockText = []

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i]
      const trimmed = rawLine.trim()

      // Handle Code Blocks
      if (trimmed.startsWith('```')) {
        if (!inCodeBlock) {
          inCodeBlock = true
          codeBlockText = []
        } else {
          inCodeBlock = false
          // Flush code block
          checkPageBreak(30)
          doc.setFillColor(15, 23, 42) // Dark background for code
          const codeString = codeBlockText.join('\n')
          const codeLines = doc.splitTextToSize(codeString, maxWidth - 20)
          const codeHeight = codeLines.length * 11 + 16

          checkPageBreak(codeHeight + 10)
          doc.roundedRect(margin, y, maxWidth, codeHeight, 4, 4, 'F')

          doc.setFont('courier', 'normal')
          doc.setFontSize(8)
          doc.setTextColor(241, 245, 249)
          doc.text(codeLines, margin + 10, y + 14)
          y += codeHeight + 12
        }
        continue
      }

      if (inCodeBlock) {
        codeBlockText.push(rawLine)
        continue
      }

      // Empty Line
      if (!trimmed) {
        y += 6
        continue
      }

      // H1 Header (# Heading)
      if (trimmed.startsWith('# ')) {
        const text = trimmed.replace(/^#\s+/, '').replace(/\*\*/g, '')
        checkPageBreak(36)
        y += 8
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(14)
        doc.setTextColor(15, 23, 42)
        const wrapped = doc.splitTextToSize(text, maxWidth)
        doc.text(wrapped, margin, y)
        y += wrapped.length * 16 + 6
        doc.setDrawColor(226, 232, 240)
        doc.line(margin, y, pageWidth - margin, y)
        y += 10
        continue
      }

      // H2 Header (## Heading)
      if (trimmed.startsWith('## ')) {
        const text = trimmed.replace(/^##\s+/, '').replace(/\*\*/g, '')
        checkPageBreak(30)
        y += 6
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
        doc.setTextColor(30, 41, 59)
        const wrapped = doc.splitTextToSize(text, maxWidth)
        doc.text(wrapped, margin, y)
        y += wrapped.length * 15 + 6
        continue
      }

      // H3 Header (### Heading)
      if (trimmed.startsWith('### ')) {
        const text = trimmed.replace(/^###\s+/, '').replace(/\*\*/g, '')
        checkPageBreak(24)
        y += 4
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10.5)
        doc.setTextColor(51, 65, 85)
        const wrapped = doc.splitTextToSize(text, maxWidth)
        doc.text(wrapped, margin, y)
        y += wrapped.length * 14 + 5
        continue
      }

      // Blockquote (> text)
      if (trimmed.startsWith('>')) {
        const text = trimmed.replace(/^>\s*/, '').replace(/\*\*/g, '')
        checkPageBreak(25)
        doc.setFillColor(238, 242, 255)
        doc.setDrawColor(99, 102, 241)
        const wrapped = doc.splitTextToSize(text, maxWidth - 24)
        const bqHeight = wrapped.length * 12 + 12

        checkPageBreak(bqHeight + 6)
        doc.rect(margin, y, 3, bqHeight, 'F')
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(9)
        doc.setTextColor(71, 85, 105)
        doc.text(wrapped, margin + 12, y + 10)
        y += bqHeight + 6
        continue
      }

      // Bullet Point (*, -, •, 1.)
      const isBullet = trimmed.match(/^[\*\-•]\s+/)
      const isNumbered = trimmed.match(/^\d+\.\s+/)

      if (isBullet || isNumbered) {
        const bulletSymbol = isNumbered ? trimmed.match(/^\d+\./)[0] : '•'
        const cleanText = trimmed.replace(/^([\*\-•]|\d+\.)\s+/, '').replace(/\*\*(.*?)\*\*/g, '$1')

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9.5)
        doc.setTextColor(51, 65, 85)

        const bulletIndent = isNumbered ? 18 : 12
        const wrapped = doc.splitTextToSize(cleanText, maxWidth - bulletIndent)
        checkPageBreak(wrapped.length * 13 + 5)

        // Draw bullet
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(79, 70, 229)
        doc.text(bulletSymbol, margin + 2, y)

        // Draw text
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(51, 65, 85)
        doc.text(wrapped, margin + bulletIndent, y)
        y += wrapped.length * 13 + 4
        continue
      }

      // Standard Paragraph
      const cleanLine = trimmed.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1')
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.setTextColor(51, 65, 85)

      const wrapped = doc.splitTextToSize(cleanLine, maxWidth)
      checkPageBreak(wrapped.length * 13 + 5)
      doc.text(wrapped, margin, y)
      y += wrapped.length * 13 + 4
    }

    // Page Numbering on all pages
    const totalPages = doc.internal.getNumberOfPages()
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(148, 163, 184)
      doc.text(
        `Generated by Visionary.ai • Page ${p} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 20,
        { align: 'center' }
      )
    }

    // Filename
    const safeBaseName = (customFilename || title || 'visionary-document')
      .replace(/\.pdf$/i, '')
      .replace(/[^a-zA-Z0-9_\-\s]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 50)

    const finalFilename = `${safeBaseName || 'visionary_report'}.pdf`

    // Generate Blob and trigger direct anchor download (works consistently across all browsers)
    try {
      const pdfBlob = doc.output('blob')
      const blobUrl = URL.createObjectURL(pdfBlob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = finalFilename
      link.style.display = 'none'
      document.body.appendChild(link)
      link.click()
      
      setTimeout(() => {
        try {
          document.body.removeChild(link)
          URL.revokeObjectURL(blobUrl)
        } catch (_) {}
      }, 1500)

      toast.success(`PDF downloaded: ${finalFilename}`)
    } catch (blobErr) {
      console.warn('Blob URL download failed, falling back to doc.save:', blobErr)
      doc.save(finalFilename)
      toast.success(`PDF downloaded: ${finalFilename}`)
    }
  } catch (err) {
    console.error('exportToPdf error:', err)
    toast.error('Failed to generate PDF. Please try again.')
  }
}
