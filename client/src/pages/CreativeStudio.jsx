import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  Image as ImageIcon,
  Eraser,
  Scissors,
  Download,
  Share2,
  Copy,
  Check,
  Upload,
  Maximize2,
  Layers,
  ExternalLink,
  Globe,
  Lock
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge } from '../components/ui'
import AiFeedbackWidget from '../components/AiFeedbackWidget'

const CreativeStudio = () => {
  const { getToken } = useAuth()
  const [activeTab, setActiveTab] = useState('generate') // 'generate' | 'remove-bg' | 'remove-object' | 'templates'

  // Image Generation States
  const [prompt, setPrompt] = useState('')
  const [selectedStyle, setSelectedStyle] = useState('Realistic')
  const [generatedImage, setGeneratedImage] = useState(null)
  const [creationId, setCreationId] = useState(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [publishToCommunity, setPublishToCommunity] = useState(false)
  const [published, setPublished] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)

  // Background Removal States
  const [bgImage, setBgImage] = useState(null)
  const [bgResult, setBgResult] = useState(null)
  const [isRemovingBg, setIsRemovingBg] = useState(false)

  // Object Removal States
  const [objImage, setObjImage] = useState(null)
  const [targetObject, setTargetObject] = useState('')
  const [objResult, setObjResult] = useState(null)
  const [isRemovingObj, setIsRemovingObj] = useState(false)
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [isImageLoading, setIsImageLoading] = useState(false)

  // Countdown timer for provider rate-limit defense
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const styles = [
    { id: 'Realistic', label: 'Realistic' },
    { id: 'Portrait style', label: 'Portrait' },
    { id: 'Cinematic 8K', label: 'Cinematic' },
    { id: 'Cyberpunk', label: 'Cyberpunk' },
    { id: 'Fantasy style', label: 'Fantasy' },
    { id: '3D style', label: '3D Style' },
    { id: 'Ghibli style', label: 'Ghibli Style' },
    { id: 'Anime style', label: 'Anime Style' }
  ]

  const selectedStyleObj = styles.find(s => s.id === selectedStyle) || styles[0]

  const handleEnhancePrompt = async () => {
    if (!prompt.trim()) {
      setPrompt('Cricketer Virat Kohli playing a batting shot at Melbourne Cricket Ground in Australia, packed stadium, photorealistic 8k')
      return
    }

    try {
      setIsEnhancingPrompt(true)
      const token = await getToken()
      const { data } = await axios.post('/api/ai/enhance-prompt', {
        prompt,
        style: selectedStyle
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success && data.enhancedPrompt) {
        setPrompt(data.enhancedPrompt)
        toast.success('Prompt optimized with typo-fixes & visual detail!')
      } else {
        setPrompt(prev => `${prev}, highly detailed, 8k cinematic lighting, photorealistic render`)
      }
    } catch {
      setPrompt(prev => `${prev}, highly detailed, 8k cinematic lighting, photorealistic render`)
    } finally {
      setIsEnhancingPrompt(false)
    }
  }

  const handleGenerateImage = async (e) => {
    e.preventDefault()
    if (!prompt.trim()) return toast.error('Please enter an image prompt')

    try {
      setIsGenerating(true)
      const token = await getToken()
      const { data } = await axios.post('/api/ai/generate-image', {
        prompt,
        style: selectedStyle,
        publish: publishToCommunity
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.rateLimited) {
        setCooldown(data.retryAfter || 1)
        toast.error(data.message || 'AI Engine cooling down. Please wait.', { icon: '⏳' })
        return
      }

      if (data.success) {
        setIsImageLoading(true)
        setGeneratedImage(data.content)
        setCreationId(data.creationId)
        setPublished(Boolean(data.publish))
        toast.success(
          data.publish
            ? 'Studio image generated & published to Community Showcase!'
            : 'Studio image generated!'
        )
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleRemoveBackground = async (e) => {
    e.preventDefault()
    if (!bgImage) return toast.error('Please select an image file')

    try {
      setIsRemovingBg(true)
      const token = await getToken()
      const formData = new FormData()
      formData.append('image', bgImage)

      const { data } = await axios.post('/api/ai/remove-image-background', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      if (data.success) {
        setBgResult(data.content)
        toast.success('Background removed successfully!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsRemovingBg(false)
    }
  }

  const handleRemoveObject = async (e) => {
    e.preventDefault()
    if (!objImage) return toast.error('Please select an image file')
    if (!targetObject.trim()) return toast.error('Please describe the object to remove')

    try {
      setIsRemovingObj(true)
      const token = await getToken()
      const formData = new FormData()
      formData.append('image', objImage)
      formData.append('object', targetObject.trim())

      const { data } = await axios.post('/api/ai/remove-image-object', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      if (data.success) {
        setObjResult(data.content)
        toast.success(`Removed "${targetObject}" from image!`)
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsRemovingObj(false)
    }
  }

  const handleTogglePublish = async () => {
    if (!creationId) {
      toast.error('Creation ID not found. Please regenerate or select from library.')
      return
    }

    try {
      setIsPublishing(true)
      const token = await getToken()
      const { data } = await axios.post(
        '/api/user/toggle-publish-creation',
        { id: creationId },
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (data.success) {
        setPublished(data.publish)
        toast.success(data.message)
      } else {
        toast.error(data.message || 'Failed to update community status')
      }
    } catch (err) {
      toast.error(err.message || 'Error updating community status')
    } finally {
      setIsPublishing(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Sparkles className="w-4 h-4" /> Creative Suite
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Creative Studio
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate AI images, remove backgrounds, and erase objects.
          </p>
        </div>
      </div>

      {/* Studio Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/60 rounded-xl w-fit overflow-x-auto">
        <button
          onClick={() => setActiveTab('generate')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'generate' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" /> Generate Image
        </button>
        <button
          onClick={() => setActiveTab('remove-bg')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'remove-bg' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Eraser className="w-3.5 h-3.5" /> Remove Background
        </button>
        <button
          onClick={() => setActiveTab('remove-object')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'remove-object' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Scissors className="w-3.5 h-3.5" /> Remove Object
        </button>
      </div>

      {/* TAB 1: GENERATIVE STUDIO */}
      {activeTab === 'generate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <Card className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Create an Image</h3>

              <form onSubmit={handleGenerateImage} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Prompt Description</label>
                    <button
                      type="button"
                      disabled={isEnhancingPrompt}
                      onClick={handleEnhancePrompt}
                      className="text-[11px] font-semibold text-primary hover:underline cursor-pointer flex items-center gap-1 disabled:opacity-50"
                    >
                      <Sparkles className={`w-3 h-3 ${isEnhancingPrompt ? 'animate-spin' : ''}`} />
                      {isEnhancingPrompt ? 'Fixing & Optimizing...' : 'Enhance Prompt'}
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Describe the image you want to generate in detail..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white font-mono leading-relaxed"
                    required
                  />
                </div>

                {/* Style Selector */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">Artistic Style</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {styles.map(s => {
                      const isSelected = selectedStyle === s.id
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedStyle(s.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium transition-all text-center cursor-pointer ${
                            isSelected
                              ? 'bg-primary text-white font-semibold shadow-2xs'
                              : 'bg-slate-50 border border-slate-200/80 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {s.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Community Showcase Choice */}
                <div className="p-3.5 rounded-xl border border-slate-200/90 bg-gradient-to-br from-slate-50 to-indigo-50/25 transition-all">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className={`p-2 rounded-lg transition-colors shrink-0 ${
                        publishToCommunity ? 'bg-primary text-white shadow-2xs' : 'bg-slate-200/80 text-slate-500'
                      }`}>
                        <Globe className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <label htmlFor="community-switch" className="text-xs font-bold text-slate-800 cursor-pointer select-none">
                            Post to Community Showcase
                          </label>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            publishToCommunity
                              ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-200 text-slate-600'
                          }`}>
                            {publishToCommunity ? 'Public' : 'Private'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {publishToCommunity
                            ? 'Will be shared publicly in the Community gallery for other creators to discover and like.'
                            : 'Keep creation private in your studio. You can toggle public sharing anytime.'}
                        </p>
                      </div>
                    </div>

                    {/* Interactive Switch */}
                    <button
                      type="button"
                      id="community-switch"
                      role="switch"
                      aria-checked={publishToCommunity}
                      onClick={() => setPublishToCommunity(!publishToCommunity)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${
                        publishToCommunity ? 'bg-primary' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          publishToCommunity ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="w-full"
                  disabled={isGenerating || !prompt.trim() || cooldown > 0}
                >
                  {isGenerating
                    ? 'Rendering Image Asset...'
                    : cooldown > 0
                    ? `Next image ready in ${cooldown}s`
                    : 'Generate Image'}
                </Button>
              </form>
            </Card>
          </div>

          <div className="lg:col-span-7">
            <Card className="p-6 flex flex-col justify-between min-h-[420px]">
              {isGenerating ? (
                <div className="h-full min-h-[380px] flex flex-col items-center justify-center py-12 text-center space-y-4">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-indigo-400 animate-spin flex items-center justify-center p-1 shadow-lg shadow-primary/25">
                      <div className="w-full h-full bg-white rounded-xl flex items-center justify-center">
                        <Sparkles className="w-7 h-7 text-primary animate-pulse" />
                      </div>
                    </div>
                    <span className="absolute -bottom-1 -right-1 flex h-4 w-4">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500"></span>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800">Ultra-Fast AI Synthesis Active</p>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Rendering image in {selectedStyleObj.label} style...
                    </p>
                  </div>
                </div>
              ) : generatedImage ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Rendered Asset</span>
                    <div className="flex items-center gap-2">
                      {published ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                          <Globe className="w-3.5 h-3.5" /> Live on Community
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                          <Lock className="w-3.5 h-3.5" /> Private Asset
                        </span>
                      )}
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        ✓ Studio Render Generated
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 min-h-[380px] max-h-[540px] flex items-center justify-center p-3 shadow-inner group relative">
                    {isImageLoading && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-xs text-white space-y-2">
                        <Sparkles className="w-6 h-6 text-primary animate-spin" />
                        <span className="text-xs font-medium text-slate-300">Streaming pixels...</span>
                      </div>
                    )}
                    <img
                      src={generatedImage}
                      alt={prompt}
                      onLoad={() => setIsImageLoading(false)}
                      onError={() => setIsImageLoading(false)}
                      className={`max-h-[500px] w-auto max-w-full rounded-xl object-contain shadow-md transition-opacity duration-300 ${
                        isImageLoading ? 'opacity-30' : 'opacity-100'
                      }`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <a
                        href={generatedImage}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </a>
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(prompt)
                          toast.success('Prompt copied to clipboard!')
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy Prompt
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {published ? (
                        <>
                          <Link
                            to="/ai/community"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-primary hover:bg-indigo-50 border border-indigo-100 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> View in Community
                          </Link>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                            onClick={handleTogglePublish}
                            disabled={isPublishing}
                          >
                            {isPublishing ? 'Updating...' : 'Remove from Community'}
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<Share2 className="w-3.5 h-3.5" />}
                          onClick={handleTogglePublish}
                          disabled={isPublishing}
                        >
                          {isPublishing ? 'Publishing...' : 'Put in Community Showcase'}
                        </Button>
                      )}
                    </div>
                  </div>

                  <AiFeedbackWidget
                    module="content_generation"
                    responseId={creationId ? `creation:${creationId}` : `image:${selectedStyle}:${generatedImage.slice(-24)}`}
                    metadata={{ taskType: 'image_generation', language: selectedStyle }}
                  />
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center py-12 text-center text-slate-400 space-y-2">
                  <ImageIcon className="w-12 h-12 opacity-40 text-primary" />
                  <p className="text-sm font-semibold text-slate-600">Your generated render will appear here</p>
                  <p className="text-xs text-slate-400 max-w-sm">Enter a prompt and select an artistic style to synthesize studio visuals.</p>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: BACKGROUND REMOVAL */}
      {activeTab === 'remove-bg' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Remove Image Background</h3>
            <p className="text-xs text-slate-500">Automated transparent background cutout powered by Cloudinary transformation pipeline.</p>

            <form onSubmit={handleRemoveBackground} className="space-y-4">
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center">
                <Upload className="w-8 h-8 mx-auto text-primary mb-2" />
                <p className="text-xs font-semibold text-slate-800">Select Image (PNG, JPG, WEBP)</p>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setBgImage(e.target.files[0])}
                  className="mt-2 text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:bg-indigo-50 file:text-primary cursor-pointer"
                />
              </div>

              <Button
                type="submit"
                size="sm"
                variant="primary"
                disabled={isRemovingBg || !bgImage}
              >
                {isRemovingBg ? 'Processing Background Cutout...' : 'Remove Background'}
              </Button>
            </form>
          </Card>

          {bgResult && (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Cutout Result</span>
                <a
                  href={bgResult}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Download Transparent PNG
                </a>
              </div>
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[linear-gradient(45deg,#f0f0f0_25%,transparent_25%),linear-gradient(-45deg,#f0f0f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f0f0f0_75%),linear-gradient(-45deg,transparent_75%,#f0f0f0_75%)] bg-[size:20px_20px] p-6 flex items-center justify-center">
                <img src={bgResult} alt="Background removed" className="max-h-96 object-contain" />
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: OBJECT REMOVAL */}
      {activeTab === 'remove-object' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Generative Object Erase</h3>
            <p className="text-xs text-slate-500">Specify an unwanted element in the image (e.g. "lamp", "person", "cable") to seamlessly inpaint the background.</p>

            <form onSubmit={handleRemoveObject} className="space-y-4">
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center">
                <Upload className="w-8 h-8 mx-auto text-primary mb-2" />
                <p className="text-xs font-semibold text-slate-800">Select Image (PNG, JPG)</p>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setObjImage(e.target.files[0])}
                  className="mt-2 text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:bg-indigo-50 file:text-primary cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Target Object to Remove</label>
                <input
                  type="text"
                  placeholder="e.g. watermark, sunglasses, pedestrian, trash can"
                  value={targetObject}
                  onChange={(e) => setTargetObject(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                  required
                />
              </div>

              <Button
                type="submit"
                size="sm"
                variant="primary"
                disabled={isRemovingObj || !objImage || !targetObject.trim()}
              >
                {isRemovingObj ? 'Inpainting and Removing...' : 'Remove Object'}
              </Button>
            </form>
          </Card>

          {objResult && (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Cleaned Result</span>
                <a
                  href={objResult}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Download Result
                </a>
              </div>
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 p-2 flex items-center justify-center">
                <img src={objResult} alt="Object removed" className="max-h-96 object-contain" />
              </div>
            </Card>
          )}
        </div>
      )}

    </div>
  )
}

export default CreativeStudio
