import React, { useEffect, useState } from 'react'
import { useAuth, useUser } from '@clerk/clerk-react'
import { Heart, Search, Sparkles, Download, Layers } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Badge, Button, EmptyState, LoadingIndicator } from '../components/ui'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const filterCategories = ['All', 'Realistic', 'Anime', 'Ghibli', '3D', 'Cartoon']

const Community = () => {
  const [creations, setCreations] = useState([])
  const [filteredCreations, setFilteredCreations] = useState([])
  const [selectedFilter, setSelectedFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)

  const { user } = useUser()
  const { getToken } = useAuth()

  const fetchCreations = async () => {
    try {
      const { data } = await axios.get('/api/user/get-published-creations', {
        headers: { Authorization: `Bearer ${await getToken()}` },
      })
      if (data.success) {
        setCreations(data.creations)
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
    setLoading(false)
  }

  const imageLikeToggle = async (id) => {
    try {
      const { data } = await axios.post(
        '/api/user/toggle-like-creation',
        { id },
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      )

      if (data.success) {
        toast.success(data.message)
        await fetchCreations()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleDownload = async (e, url, id) => {
    e.stopPropagation()
    try {
      const response = await fetch(url, { mode: 'cors' })
      const blob = await response.blob()
      const downloadUrl = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = `community-creation-${id}.png`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(downloadUrl)
    } catch {
      toast.error('Failed to download image')
    }
  }

  useEffect(() => {
    if (user) {
      fetchCreations()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Filter & Search handler
  useEffect(() => {
    let result = creations

    if (selectedFilter !== 'All') {
      result = result.filter((item) =>
        item.prompt?.toLowerCase().includes(selectedFilter.toLowerCase())
      )
    }

    if (searchQuery.trim()) {
      result = result.filter((item) =>
        item.prompt?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    setFilteredCreations(result)
  }, [creations, selectedFilter, searchQuery])

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/70 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Community Showcase
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Discover what people are creating with Visionary AI tools worldwide.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search prompts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-white rounded-xl border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition-colors"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {filterCategories.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedFilter(category)}
            className={`px-4 py-1.5 text-xs font-semibold rounded-full border transition-all duration-150 cursor-pointer select-none shrink-0 ${
              selectedFilter === category
                ? 'bg-primary text-white border-primary shadow-2xs'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Content Gallery Area */}
      {loading ? (
        <LoadingIndicator
          message="Loading community creations..."
          subtext="Fetching the latest public creations and artwork."
        />
      ) : filteredCreations.length === 0 ? (
        <Card>
          <EmptyState
            icon={Layers}
            title="No creations found"
            description={
              searchQuery || selectedFilter !== 'All'
                ? 'No community artworks match your current filter criteria.'
                : 'Be the first to publish an image to the community gallery!'
            }
            action={
              (searchQuery || selectedFilter !== 'All') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedFilter('All')
                    setSearchQuery('')
                  }}
                >
                  Reset Filters
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCreations.map((creation) => {
            const isLiked = creation.likes?.includes(user?.id)

            return (
              <div
                key={creation.id}
                className="group relative bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col justify-between"
              >
                {/* Image Container */}
                <div className="aspect-square w-full overflow-hidden bg-slate-100 relative">
                  <img
                    src={creation.content}
                    alt={creation.prompt}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
                    loading="lazy"
                  />

                  {/* Top Badges */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                    <Badge variant="primary" size="sm">
                      {creation.type || 'image'}
                    </Badge>

                    <button
                      onClick={(e) => handleDownload(e, creation.content, creation.id)}
                      title="Download image"
                      className="p-1.5 rounded-full bg-white/90 backdrop-blur-xs text-slate-600 hover:text-slate-900 shadow-2xs transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Info Bar */}
                <div className="p-4 sm:p-5 flex flex-col justify-between flex-1">
                  <p className="text-xs sm:text-sm font-medium text-slate-800 line-clamp-2 leading-relaxed">
                    "{creation.prompt}"
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1 font-medium text-slate-500">
                      <Sparkles className="w-3 h-3 text-primary" /> AI Creation
                    </span>

                    <button
                      onClick={() => imageLikeToggle(creation.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer select-none ${
                        isLiked
                          ? 'bg-rose-50 text-rose-600 border border-rose-200/70'
                          : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 transition-transform active:scale-125 ${
                          isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                        }`}
                      />
                      <span>{creation.likes?.length || 0}</span>
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Community
