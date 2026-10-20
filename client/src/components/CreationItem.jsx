import React, { useState } from 'react'
import { MarkdownRenderer } from './MarkdownRenderer'
import { Trash2, Download, Clipboard, Globe } from 'lucide-react'
import Swal from 'sweetalert2'

const CreationItem = ({ item, onDelete }) => {
  const [expanded, setExpanded] = useState(false)

  const handleDownload = async (e) => {
    e.stopPropagation()
    try {
      const response = await fetch(item.content, { mode: 'cors' })
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `creation-${item.id}.png`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      Swal.fire('Error', 'Failed to download image.', 'error')
    }
  }

  const handleCopyContent = (e) => {
    e.stopPropagation()
    if (!item.content) return
    navigator.clipboard.writeText(item.content).then(() => {
      Swal.fire({
        position: 'top-end',
        icon: 'success',
        title: 'Copied to clipboard!',
        showConfirmButton: false,
        timer: 1500,
        toast: true,
      })
    })
  }

  // Function to truncate prompt for summaries
  const truncatedPrompt = (prompt, type) => {
    if (!prompt) return ''
    if (type === 'summary' && prompt.length > 150) {
      return prompt.slice(110, 200) + '...'
    }
    return prompt
  }

  return (
    <div
      onClick={() => setExpanded(!expanded)}
      className="p-4 max-w-5xl text-sm bg-white border border-gray-200 rounded-lg cursor-pointer"
    >
      <div className="flex justify-between items-center gap-4">
        <div>
          <h2>{truncatedPrompt(item.prompt, item.type)}</h2>
          <p className="text-gray-500">
            {item.type} - {new Date(item.created_at).toLocaleDateString()}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Community badge for published items */}
          {item.type === 'image' && item.publish && (
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
              <Globe className="w-3 h-3" /> Community
            </span>
          )}

          {/* Type badge */}
          <button className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] px-4 py-1 rounded-full">
            {item.type}
          </button>

          {/* Download button (only for images) */}
          {item.type === 'image' && (
            <button
              onClick={handleDownload}
              className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] p-2 rounded-full hover:bg-[#DBEAFE]"
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          {/* Copy content button for article, quick-code, and summary */}
          {(item.type === 'article' || item.type === 'quick-code' || item.type === 'summary') && (
            <button
              onClick={handleCopyContent}
              className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] p-2 rounded-full hover:bg-[#DBEAFE]"
              aria-label="Copy content"
            >
              <Clipboard className="w-4 h-4" />
            </button>
          )}

          {/* Delete button */}
          <button
            onClick={(e) => {
              e.stopPropagation()
              Swal.fire({
                title: 'Are you sure?',
                text: "This will permanently delete the creation.",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#3085d6',
                confirmButtonText: 'Yes, delete it!',
                cancelButtonText: 'Cancel',
              }).then((result) => {
                if (result.isConfirmed) {
                  onDelete(item.id)
                  Swal.fire('Deleted!', 'Your creation has been deleted.', 'success')
                }
              })
            }}
            className="p-2 rounded-lg hover:bg-red-100 text-red-600"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      {expanded && (
        <div>
          {item.type === 'image' ? (
            <div>
              <img
                src={item.content}
                alt="image"
                className="mt-3 w-full max-w-md"
              />
            </div>
          ) : (
            <div className="mt-3 h-full overflow-y-auto text-sm text-slate-700">
              <MarkdownRenderer content={item.content} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default CreationItem
