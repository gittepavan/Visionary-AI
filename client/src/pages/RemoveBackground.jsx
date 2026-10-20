import React, { useState } from 'react'
import { Eraser, Sparkles, Download, UploadCloud, FileImage } from 'lucide-react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  EmptyState,
  LoadingIndicator,
} from '../components/ui'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const RemoveBackground = () => {
  const [input, setInput] = useState(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [content, setContent] = useState('')

  const { getToken } = useAuth()

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setInput(file)
      setPreview(URL.createObjectURL(file))
    }
  }

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    if (!input) {
      toast.error('Please select an image first')
      return
    }

    try {
      setLoading(true)
      const formData = new FormData()
      formData.append('image', input)

      const { data } = await axios.post(
        '/api/ai/remove-image-background',
        formData,
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      )

      if (data.success) {
        setContent(data.content)
      } else {
        toast.error(data.message || 'Failed to remove background')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
    }
    setLoading(false)
  }

  const handleDownload = async (e) => {
    e?.stopPropagation()
    if (!content) return
    try {
      const response = await fetch(content, { mode: 'cors' })
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)

      const originalName = input?.name
        ? input.name.replace(/\.[^/.]+$/, '')
        : 'image'

      const a = document.createElement('a')
      a.href = url
      a.download = `${originalName}-no-bg.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Downloaded image with transparent background!')
    } catch {
      toast.error('Failed to download image')
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Background Removal
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Automatically extract subjects and eliminate photo backgrounds with precision edge detection.
        </p>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Upload Form */}
        <Card className="lg:col-span-5">
          <form onSubmit={onSubmitHandler}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eraser className="w-5 h-5 text-primary stroke-[2]" />
                Image Upload
              </CardTitle>
              <CardDescription>
                Select a portrait, product, or subject photograph.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Dropzone container */}
              <label className="relative border-2 border-dashed border-slate-200 hover:border-primary/60 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-slate-50 block">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                  required
                />
                {preview ? (
                  <div className="space-y-3">
                    <img
                      src={preview}
                      alt="Upload preview"
                      className="max-h-48 rounded-xl object-contain mx-auto border border-slate-200"
                    />
                    <p className="text-xs text-slate-500 font-medium">
                      {input?.name} • Click to replace
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary mx-auto">
                      <UploadCloud className="w-6 h-6 stroke-[1.8]" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Click to upload image
                    </p>
                    <p className="text-xs text-slate-400">
                      Supports JPG, PNG, WEBP up to 10MB
                    </p>
                  </div>
                )}
              </label>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={loading}
                  className="w-full justify-center"
                  leftIcon={<Sparkles className="w-4 h-4" />}
                >
                  Remove Background
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>

        {/* Right Column: Processed Result Panel */}
        <Card className="lg:col-span-7 min-h-[460px] flex flex-col justify-between">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <CardTitle>Processed Output</CardTitle>
              <CardDescription>Transparent cutout ready for use</CardDescription>
            </div>

            {content && (
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleDownload}
              >
                Download PNG
              </Button>
            )}
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-center items-center p-6">
            {loading ? (
              <LoadingIndicator
                message="Processing your image..."
                subtext="Isolating foreground subject with Cloudinary AI background removal."
              />
            ) : !content ? (
              <EmptyState
                icon={FileImage}
                title="No image processed yet"
                description="Upload a photo on the left and click 'Remove Background' to generate the cutout."
              />
            ) : (
              <div className="w-full flex flex-col items-center">
                {/* Checkerboard container for transparent background */}
                <div
                  className="max-w-md w-full rounded-2xl overflow-hidden border border-slate-200 shadow-md p-4"
                  style={{
                    backgroundImage:
                      'radial-gradient(#CBD5E1 1px, transparent 1px), radial-gradient(#CBD5E1 1px, #F8FAFC 1px)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 8px 8px',
                  }}
                >
                  <img
                    src={content}
                    alt="Background removed"
                    className="w-full h-auto object-contain max-h-96 mx-auto"
                  />
                </div>
                <div className="mt-4 flex items-center justify-between w-full max-w-md text-xs text-slate-400">
                  <span>Transparent Alpha Channel PNG</span>
                  <button
                    onClick={handleDownload}
                    className="text-primary font-semibold hover:underline cursor-pointer"
                  >
                    Save File →
                  </button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default RemoveBackground
