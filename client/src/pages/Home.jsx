import React from 'react'
import Navbar from '../components/Navbar'
import Hero from '../components/Hero'
import AiTools from '../components/AiTools'
import HowItWorks from '../components/HowItWorks'
import Features from '../components/Features'
import CommunityPreview from '../components/CommunityPreview'
import Plan from '../components/Plan'
import FinalCta from '../components/FinalCta'
import Footer from '../components/Footer'

const Home = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-100 selection:text-primary">
      {/* 1. Navbar */}
      <Navbar />

      <main>
        {/* 2. Hero Section */}
        <Hero />

        {/* 3. AI Tools Section */}
        <AiTools />

        {/* 4. How It Works */}
        <HowItWorks />

        {/* 5. Benefits / Features */}
        <Features />

        {/* 6. Community Preview */}
        <CommunityPreview />

        {/* 7. Pricing Preview */}
        <Plan />

        {/* 8. Final CTA */}
        <FinalCta />
      </main>

      {/* 9. Footer */}
      <Footer />
    </div>
  )
}

export default Home
