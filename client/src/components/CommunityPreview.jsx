import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles, Heart } from 'lucide-react'
import { assets } from '../assets/assets'
import axios from 'axios'
import Button from './ui/Button'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const fallbackCreations = [
  {
    id: 'f1',
    prompt: 'Spiderman on sports bicycle, anime art style, cinematic lighting',
    content: assets.ai_gen_img_1,
    likes: ['user1', 'user2', 'user3', 'user4'],
  },
  {
    id: 'f2',
    prompt: 'Studio Ghibli aesthetic cottage, lush watercolor meadow at sunset',
    content: assets.ai_gen_img_2,
    likes: ['user1', 'user2', 'user3', 'user4', 'user5', 'user6'],
  },
  {
    id: 'f3',
    prompt: 'Futuristic AI neon cityscape with high-speed bullet train, 8k render',
    content: assets.ai_gen_img_3,
    likes: ['user1', 'user2'],
  },
]

const CommunityPreview = () => {
  const navigate = useNavigate()
  const [creations, setCreations] = useState([])

  useEffect(() => {
    let isMounted = true
    const fetchPublic = async () => {
      try {
        const { data } = await axios.get('/api/user/get-published-creations')
        if (data?.success && data.creations?.length > 0 && isMounted) {
          setCreations(data.creations.slice(0, 3))
        } else if (isMounted) {
          setCreations(fallbackCreations)
        }
      } catch {
        if (isMounted) setCreations(fallbackCreations)
      }
    }
    fetchPublic()
    return () => {
      isMounted = false
    }
  }, [])

  const displayList = creations.length > 0 ? creations : fallbackCreations

  return (
    <section id="community" className="py-20 sm:py-28 bg-slate-50/70 border-t border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 sm:mb-16 gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-primary text-xs font-semibold uppercase tracking-wider mb-3">
              Creator Gallery
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Community Showcase
            </h2>
            <p className="mt-2 text-base text-slate-600 font-normal">
              Explore stunning visual concepts generated and shared by creators across the world.
            </p>
          </div>

          <Button
            variant="outline"
            size="md"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => navigate('/ai/community')}
          >
            View All Creations
          </Button>
        </div>

        {/* Responsive Gallery Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {displayList.map((item, index) => (
            <div
              key={item.id || index}
              onClick={() => navigate('/ai/community')}
              className="group relative rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col"
            >
              <div className="aspect-square w-full overflow-hidden bg-slate-100 relative">
                <img
                  src={item.content}
                  alt={item.prompt}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-103"
                  loading="lazy"
                />
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-xs text-xs font-semibold text-slate-700 flex items-center gap-1.5 shadow-2xs">
                  <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                  <span>{item.likes?.length || 0}</span>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-700 font-medium line-clamp-2 leading-relaxed">
                  "{item.prompt}"
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1 text-primary font-medium">
                    <Sparkles className="w-3 h-3" /> AI Art
                  </span>
                  <span className="text-slate-500 group-hover:text-primary transition-colors">
                    Remix Prompt →
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default CommunityPreview
