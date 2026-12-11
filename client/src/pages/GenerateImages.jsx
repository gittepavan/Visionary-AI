import React, { useState } from 'react'
import { Sparkles, Download, Image as ImageIcon } from 'lucide-react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import AiFeedbackWidget from '../components/AiFeedbackWidget'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Textarea,
  PillSelector,
  Toggle,
  Button,
  EmptyState,
  LoadingIndicator,
  Badge,
} from '../components/ui'

const imageStyles = [
  'Realistic',
  'Ghibli style',
  'Anime style',
  'Cartoon style',
  'Fantasy style',
  'Realistic style',
  '3D style',
  'Portrait style',
]

const GenerateImages = () => {
  const [selectedStyle, setSelectedStyle] = useState('Realistic')
  const [input, setInput] = useState('')
  const [publish, setPublish] = useState(false)
  const [loading, setLoading] = useState(false)
  const [content, setContent] = useState('')
  const [creationId, setCreationId] = useState(null)

  const { getToken } = useAuth()

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    if (!input.trim()) {
      toast.error('Please describe what image you want to generate')
      return
    }

    try {
      setLoading(true)
      const prompt = `Generate an image of ${input} in the style ${selectedStyle}`

      const { data } = await axios.post(
        '/api/ai/generate-image',
        { prompt, input, style: selectedStyle, publish },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      )

      if (data.success) {
        setContent(data.content)
        setCreationId(data.creationId || null)
      } else {
        toast.error(data.message || 'Failed to generate image')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
    }
    setLoading(false)
  }

  const handleDownload = async () => {
    if (!content) return
    try {
      const response = await fetch(content, { mode: 'cors' })
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)

      const safeName =
        input
          .replace(/[^a-z0-9]/gi, '_')
          .trim()
          .substring(0, 40) || 'creation'

      const a = document.createElement('a')
      a.href = url
      a.download = `${safeName}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Image downloaded!')
    } catch {
      toast.error('Failed to download image')
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          AI Image Generator
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Turn descriptive prompts into stunning photorealistic, 3D, and artistic illustrations.
        </p>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Image Generation Parameters */}
        <Card className="lg:col-span-5">
          <form onSubmit={onSubmitHandler}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-primary stroke-[2]" />
                Creative Parameters
              </CardTitle>
              <CardDescription>
                Describe the scene and choose your visual rendering style.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <Textarea
                label="Image Prompt"
                placeholder="e.g. A futuristic electric sports car speeding through a rainy neon city..."
                rows={4}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                required
              />

              <PillSelector
                label="Artistic Style"
                options={imageStyles}
                value={selectedStyle}
                onChange={(style) => setSelectedStyle(style)}
              />

              <div className="pt-1 border-t border-slate-100">
                <Toggle
                  label="Publish to Community Gallery"
                  description="Allow other creators to discover and like this creation."
                  checked={publish}
                  onChange={(val) => setPublish(val)}
                />
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={loading}
                  className="w-full justify-center"
                  leftIcon={<Sparkles className="w-4 h-4" />}
                >
                  Generate Image
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>

        {/* Right Column: Image Preview Panel */}
        <Card className="lg:col-span-7 min-h-[460px] flex flex-col justify-between">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <CardTitle>Render Output</CardTitle>
              <CardDescription>Studio quality HD generation</CardDescription>
            </div>

            {content && (
              <div className="flex items-center gap-2">
                <Badge variant="primary" size="sm">{selectedStyle}</Badge>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={handleDownload}
                >
                  Download Image
                </Button>
              </div>
            )}
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-center items-center p-6">
            {loading ? (
              <LoadingIndicator
                message="Creating your image..."
                subtext="Synthesizing lighting, composition, and details with AI rendering engine."
              />
            ) : !content ? (
              <EmptyState
                icon={ImageIcon}
                title="No image generated yet"
                description="Describe your visual concept on the left and click 'Generate Image' to start rendering."
              />
            ) : (
              <div className="w-full flex flex-col items-center">
                <div className="max-w-lg w-full rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-slate-50">
                  <img
                    src={content}
                    alt="AI Generated visual"
                    className="w-full h-auto object-cover"
                  />
                </div>
                <div className="mt-4 flex items-center justify-between w-full max-w-lg text-xs text-slate-400">
                  <span>HD 768px • Clean Watermark-Free</span>
                  <button
                    onClick={handleDownload}
                    className="text-primary font-semibold hover:underline cursor-pointer"
                  >
                    Save to Device
                  </button>
                </div>
                <div className="w-full max-w-lg">
                  <AiFeedbackWidget
                    module="content_generation"
                    responseId={creationId ? `creation:${creationId}` : `image:${selectedStyle}:${content.slice(-24)}`}
                    metadata={{ taskType: 'image_generation', language: selectedStyle }}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default GenerateImages
