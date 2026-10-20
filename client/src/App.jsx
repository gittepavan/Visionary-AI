import React from 'react'
import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Layout from './pages/Layout'
import Dashboard from './pages/Dashboard'
import Workspace from './pages/Workspace'
import DocumentIntelligence from './pages/DocumentIntelligence'
import WriteArticle from './pages/WriteArticle'
import QuickCode from './pages/QuickCode'
import CareerAssistant from './pages/CareerAssistant'
import CreativeStudio from './pages/CreativeStudio'
import Workflows from './pages/Workflows'
import History from './pages/History'
import Settings from './pages/Settings'
import AdminDashboard from './pages/AdminDashboard'
import GenerateImages from './pages/GenerateImages'
import RemoveBackground from './pages/RemoveBackground'
import RemoveObject from './pages/RemoveObject'
import ReviewResume from './pages/ReviewResume'
import Community from './pages/Community'
import SummarizeArticle from './pages/SummarizeArticle'
import Plan from './components/Plan'
import { Toaster } from 'react-hot-toast'

const App = () => {
  return (
    <div>
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'text-sm font-medium text-slate-800 shadow-md rounded-xl border border-slate-200/80',
          duration: 3500,
        }}
      />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/ai" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="workspace" element={<Workspace />} />
          <Route path="documents" element={<DocumentIntelligence />} />
          <Route path="write-article" element={<WriteArticle />} />
          <Route path="summarize-article" element={<SummarizeArticle />} />
          <Route path="quick-code" element={<QuickCode />} />
          <Route path="career" element={<CareerAssistant />} />
          <Route path="creative-studio" element={<CreativeStudio />} />
          <Route path="workflows" element={<Workflows />} />
          <Route path="history" element={<History />} />
          <Route path="community" element={<Community />} />
          <Route path="pricing" element={<div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto"><Plan /></div>} />
          <Route path="settings" element={<Settings />} />
          <Route path="admin" element={<AdminDashboard />} />

          {/* Backwards-compatible direct tool routes */}
          <Route path="generate-images" element={<GenerateImages />} />
          <Route path="remove-background" element={<RemoveBackground />} />
          <Route path="remove-object" element={<RemoveObject />} />
          <Route path="review-resume" element={<ReviewResume />} />
        </Route>
      </Routes>
    </div>
  )
}

export default App
