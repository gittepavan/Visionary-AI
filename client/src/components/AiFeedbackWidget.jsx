import React, { useEffect, useState } from 'react'
import { ThumbsUp, ThumbsDown, CheckCircle2, Gauge, MessageSquarePlus, Send, X } from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import api from '../utils/api'

const ISSUE_OPTIONS = [
  { value: 'inaccurate', label: 'Inaccurate' },
  { value: 'incomplete', label: 'Incomplete' },
  { value: 'irrelevant', label: 'Irrelevant' },
  { value: 'hallucination', label: 'Unsupported Claim' },
  { value: 'formatting', label: 'Formatting / UX' },
  { value: 'slow_or_broken', label: 'Broken / Slow' },
  { value: 'other', label: 'Other' },
]

const AiFeedbackWidget = ({
  module,
  responseId,
  metadata = {},
  evaluationPayload = null,
  dark = false,
}) => {
  const { getToken } = useAuth()
  const [rating, setRating] = useState(null)
  const [issueCategory, setIssueCategory] = useState('inaccurate')
  const [comment, setComment] = useState('')
  const [showCommentBox, setShowCommentBox] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)

  const [evalLoading, setEvalLoading] = useState(false)
  const [evaluation, setEvaluation] = useState(null)
  const [showEvalDetails, setShowEvalDetails] = useState(false)

  useEffect(() => {
    setRating(null)
    setComment('')
    setShowCommentBox(false)
    setSavedNotice(false)
    setEvaluation(null)
    setShowEvalDetails(false)

    let cancelled = false
    const loadExistingFeedback = async () => {
      if (!module || !responseId) return
      try {
        const token = await getToken()
        if (!token) return
        const { data } = await api.get(
          `/api/feedback/my?module=${encodeURIComponent(module)}&responseId=${encodeURIComponent(String(responseId))}`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        const existing = data?.feedback?.[0]
        if (!cancelled && existing) {
          setRating(existing.rating)
          if (existing.issue_category) setIssueCategory(existing.issue_category)
          if (existing.comment) setComment(existing.comment)
        }
      } catch {
        // non-blocking
      }
    }
    loadExistingFeedback()
    return () => {
      cancelled = true
    }
  }, [module, responseId, getToken])

  if (!module || !responseId) return null

  const submitFeedback = async (chosenRating, withComment = false) => {
    try {
      setSubmitting(true)
      const token = await getToken()
      const { data } = await api.post(
        '/api/feedback',
        {
          module,
          responseId: String(responseId),
          rating: chosenRating,
          issueCategory: chosenRating === 'down' ? issueCategory : 'helpful',
          comment: withComment ? comment.trim() : '',
          metadata,
          evaluationPayload: !evaluation ? evaluationPayload : null,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (data.success) {
        setRating(chosenRating)
        setSavedNotice(true)
        if (data.evaluation) setEvaluation(data.evaluation)
        if (withComment) setShowCommentBox(false)
        toast.success('Feedback recorded. Thank you!')
      } else {
        toast.error(data.message || 'Could not save feedback')
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save feedback')
    } finally {
      setSubmitting(false)
    }
  }

  const handleThumbClick = (chosen) => {
    setRating(chosen)
    if (chosen === 'down') {
      setShowCommentBox(true)
    }
    submitFeedback(chosen, false)
  }

  const handleRunEvaluation = async () => {
    if (!evaluationPayload) return
    if (evaluation) {
      setShowEvalDetails((prev) => !prev)
      return
    }
    try {
      setEvalLoading(true)
      const token = await getToken()
      const { data } = await api.post(
        '/api/feedback/evaluate',
        {
          module,
          responseId: String(responseId),
          prompt: evaluationPayload.prompt || '',
          responseText: evaluationPayload.responseText || '',
          context: evaluationPayload.context || {},
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (data.success && data.evaluation) {
        setEvaluation(data.evaluation)
        setShowEvalDetails(true)
      } else {
        toast.error(data.message || 'Evaluation unavailable')
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Evaluation failed')
    } finally {
      setEvalLoading(false)
    }
  }

  const textMuted = dark ? 'text-slate-400' : 'text-slate-500'
  const borderClass = dark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200/80 bg-slate-50/70'

  return (
    <div className={`mt-3 rounded-xl border px-3 py-2 text-xs ${borderClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`font-medium ${textMuted}`}>Was this helpful?</span>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleThumbClick('up')}
            title="Helpful response"
            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
              rating === 'up'
                ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                : dark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleThumbClick('down')}
            title="Report issue with response"
            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
              rating === 'down'
                ? 'bg-rose-100 border-rose-300 text-rose-700'
                : dark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-700'
            }`}
          >
            <ThumbsDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowCommentBox((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
              dark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MessageSquarePlus className="w-3 h-3" />
            <span>{showCommentBox ? 'Hide Note' : 'Feedback Note'}</span>
          </button>

          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-semibold">
              <CheckCircle2 className="w-3 h-3" /> Saved
            </span>
          )}
        </div>

        {evaluationPayload && (
          <button
            type="button"
            onClick={handleRunEvaluation}
            disabled={evalLoading}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              evaluation
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : dark
                ? 'border-slate-700 text-indigo-300 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-indigo-700 hover:bg-indigo-50'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>
              {evalLoading
                ? 'Scoring...'
                : evaluation
                ? `Overall Quality Estimate: ${evaluation.overall_score}/100`
                : 'Evaluate Quality'}
            </span>
          </button>
        )}
      </div>

      {showCommentBox && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {(rating === 'down' || !rating) && (
              <select
                value={issueCategory}
                onChange={(e) => setIssueCategory(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] ${
                  dark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                {ISSUE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Issue: {opt.label}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              maxLength={500}
              placeholder="Optional feedback on accuracy, relevance, or missing details..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className={`flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border text-[11px] ${
                dark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
              }`}
            />
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitFeedback(rating || 'down', true)}
              className="px-2.5 py-1.5 rounded-lg bg-primary text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3 h-3" /> Save
            </button>
            <button
              type="button"
              onClick={() => setShowCommentBox(false)}
              className={`p-1 rounded-lg ${textMuted} hover:opacity-80 cursor-pointer`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {showEvalDetails && evaluation && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className={`p-2 rounded-lg border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <span className={textMuted}>Relevance Score</span>
              <div className="font-bold">{evaluation.relevance_score}/100</div>
            </div>
            <div className={`p-2 rounded-lg border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <span className={textMuted}>Completeness Score</span>
              <div className="font-bold">{evaluation.completeness_score}/100</div>
            </div>
            <div className={`p-2 rounded-lg border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <span className={textMuted}>
                {evaluation.ground_truth_available ? 'Groundedness Indicator' : 'Factual Accuracy'}
              </span>
              <div className="font-bold">
                {evaluation.ground_truth_available && evaluation.accuracy_grounding_score !== null
                  ? `${evaluation.accuracy_grounding_score}/100`
                  : 'N/A (No ground truth)'}
              </div>
            </div>
            <div className={`p-2 rounded-lg border ${dark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
              <span className={textMuted}>Clarity Score</span>
              <div className="font-bold">{evaluation.clarity_score}/100</div>
            </div>
          </div>
          <p className={`text-[11px] leading-relaxed ${textMuted}`}>
            {evaluation.evaluation_summary} (Method: <code className="font-mono">{evaluation.evaluation_method}</code>)
          </p>
        </div>
      )}
    </div>
  )
}

export default AiFeedbackWidget
