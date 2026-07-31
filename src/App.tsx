import { useState, useEffect, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { 
  Eye, 
  Clock, 
  Globe, 
  Camera, 
  TrendingUp, 
  Activity,
  BarChart3,
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  Pause,
  Play
} from 'lucide-react'

const API_BASE_URL = 'https://3702197c-fc89-421c-abf4-6225b23beb16.preview.shogo.ai/api'

// Demo user ID for testing
const DEMO_USER_ID = 'user_demo_123'

interface Stats {
  sessions: number
  activities: number
  screenshots: number
  totalDuration: number
}

interface DomainStat {
  domain: string
  count: number
  duration: number
}

interface CategoryStat {
  category: string
  count: number
  duration: number
}

interface DailyActivity {
  date: string
  count: number
  total_duration: number
}

interface Analytics {
  summary: {
    totalActivities: number
    totalScreenshots: number
    totalDuration: number
    averageDailyActivities: number
  }
  topDomains: DomainStat[]
  categories: CategoryStat[]
  dailyActivity: DailyActivity[]
}

interface Session {
  id: string
  title: string
  startedAt: string
  endedAt: string | null
  _count: {
    activities: number
    screenshots: number
  }
}

export default function App() {
  const [userId] = useState(DEMO_USER_ID)
  const [stats, setStats] = useState<Stats | null>(null)
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  const [isTracking, setIsTracking] = useState(true)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 30000) // Refresh every 30s
    return () => clearInterval(interval)
  }, [userId])

  async function loadData() {
    try {
      setLoading(true)
      
      // Load stats
      const statsRes = await fetch(`${API_BASE_URL}/users/${userId}/stats`)
      const statsData = await statsRes.json()
      setStats(statsData.stats)
      
      // Load analytics
      const analyticsRes = await fetch(`${API_BASE_URL}/analytics/summary?userId=${userId}&days=7`)
      const analyticsData = await analyticsRes.json()
      setAnalytics(analyticsData)
      
      // Load sessions
      const sessionsRes = await fetch(`${API_BASE_URL}/users/${userId}/sessions?limit=5`)
      const sessionsData = await sessionsRes.json()
      setSessions(sessionsData.sessions || [])
      
    } catch (error) {
      console.error('Failed to load data:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDuration = (seconds: number) => {
    if (!seconds) return '0m'
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    if (hours > 0) return `${hours}h ${minutes}m`
    return `${minutes}m`
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()

    if (diff < 60000) return 'Just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return date.toLocaleDateString()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <header className="border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center">
                <Eye className="w-6 h-6 text-slate-900" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">EyeFlow</h1>
                <p className="text-sm text-slate-400">Visual AI Agent</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isTracking ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
                <span className="text-sm text-slate-300">{isTracking ? 'Tracking Active' : 'Paused'}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsTracking(!isTracking)}
                className="border-slate-600 hover:bg-slate-700"
              >
                {isTracking ? <Pause className="w-4 h-4 mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                {isTracking ? 'Pause' : 'Resume'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-300">Total Activities</CardTitle>
              <Activity className="h-4 w-4 text-emerald-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{stats?.activities || 0}</div>
              <p className="text-xs text-slate-400">
                <span className="text-emerald-400 flex items-center">
                  <ArrowUpRight className="w-3 h-3 mr-1" />
                  +12%
                </span>
                from last week
              </p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-300">Screenshots</CardTitle>
              <Camera className="h-4 w-4 text-cyan-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{stats?.screenshots || 0}</div>
              <p className="text-xs text-slate-400">
                <span className="text-emerald-400 flex items-center">
                  <ArrowUpRight className="w-3 h-3 mr-1" />
                  +8%
                </span>
                from last week
              </p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-300">Active Time</CardTitle>
              <Clock className="h-4 w-4 text-amber-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{formatDuration(stats?.totalDuration || 0)}</div>
              <p className="text-xs text-slate-400">
                <span className="text-emerald-400 flex items-center">
                  <ArrowUpRight className="w-3 h-3 mr-1" />
                  +15%
                </span>
                from last week
              </p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700/50">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-300">Sessions</CardTitle>
              <Globe className="h-4 w-4 text-purple-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{stats?.sessions || 0}</div>
              <p className="text-xs text-slate-400">
                <span className="text-red-400 flex items-center">
                  <ArrowDownRight className="w-3 h-3 mr-1" />
                  -3%
                </span>
                from last week
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1">
            <TabsTrigger value="overview" className="data-[state=active]:bg-slate-700">
              <BarChart3 className="w-4 h-4 mr-2" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="domains" className="data-[state=active]:bg-slate-700">
              <Globe className="w-4 h-4 mr-2" />
              Top Domains
            </TabsTrigger>
            <TabsTrigger value="categories" className="data-[state=active]:bg-slate-700">
              <PieChart className="w-4 h-4 mr-2" />
              Categories
            </TabsTrigger>
            <TabsTrigger value="sessions" className="data-[state=active]:bg-slate-700">
              <Activity className="w-4 h-4 mr-2" />
              Sessions
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Activity Chart */}
              <Card className="bg-slate-800/50 border-slate-700/50">
                <CardHeader>
                  <CardTitle className="text-white">Daily Activity</CardTitle>
                  <CardDescription>Activities per day over the last week</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64 flex items-end justify-between gap-2">
                    {analytics?.dailyActivity?.map((day, i) => {
                      const maxCount = Math.max(...analytics.dailyActivity.map(d => d.count))
                      const height = maxCount > 0 ? (day.count / maxCount) * 100 : 0
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2">
                          <div className="text-xs text-slate-400">{day.count}</div>
                          <div 
                            className="w-full bg-gradient-to-t from-emerald-500 to-cyan-400 rounded-t-lg transition-all duration-300"
                            style={{ height: `${height}%`, minHeight: '4px' }}
                          />
                          <div className="text-xs text-slate-500">
                            {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
                          </div>
                        </div>
                      )
                    })}
                    {(!analytics?.dailyActivity || analytics.dailyActivity.length === 0) && (
                      <div className="w-full h-full flex items-center justify-center text-slate-500">
                        No data available
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Category Distribution */}
              <Card className="bg-slate-800/50 border-slate-700/50">
                <CardHeader>
                  <CardTitle className="text-white">Category Distribution</CardTitle>
                  <CardDescription>Time spent by category</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {analytics?.categories?.map((cat, i) => {
                      const totalDuration = analytics.categories.reduce((sum: number, c) => sum + (c.duration || 0), 0)
                      const percentage = totalDuration > 0 ? ((cat.duration || 0) / totalDuration) * 100 : 0
                      const colors: Record<string, string> = {
                        work: 'from-emerald-500 to-teal-400',
                        social: 'from-rose-500 to-pink-400',
                        entertainment: 'from-amber-500 to-yellow-400',
                        research: 'from-blue-500 to-indigo-400',
                        shopping: 'from-purple-500 to-violet-400',
                        other: 'from-slate-500 to-gray-400'
                      }

                      return (
                        <div key={i} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-slate-300 capitalize">{cat.category || 'Other'}</span>
                            <span className="text-sm text-slate-400">{formatDuration(cat.duration)}</span>
                          </div>
                          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full bg-gradient-to-r ${colors[cat.category || 'other'] || colors.other} rounded-full transition-all duration-500`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                    {(!analytics?.categories || analytics.categories.length === 0) && (
                      <div className="text-center text-slate-500 py-8">
                        No category data available
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Domains Tab */}
          <TabsContent value="domains">
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-white">Top Domains</CardTitle>
                <CardDescription>Most visited websites</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics?.topDomains?.map((domain, i) => {
                    const maxDuration = Math.max(...analytics.topDomains.map(d => d.duration || 0))
                    const percentage = maxDuration > 0 ? ((domain.duration || 0) / maxDuration) * 100 : 0
                    
                    return (
                      <div key={i} className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center text-sm font-medium text-slate-300">
                          {i + 1}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium text-white">{domain.domain}</span>
                            <span className="text-sm text-slate-400">{domain.count} visits</span>
                          </div>
                          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all duration-500"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-sm text-slate-400 w-16 text-right">
                          {formatDuration(domain.duration)}
                        </div>
                      </div>
                    )
                  })}
                  {(!analytics?.topDomains || analytics.topDomains.length === 0) && (
                    <div className="text-center text-slate-500 py-8">
                      No domain data available
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Categories Tab */}
          <TabsContent value="categories">
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-white">Category Breakdown</CardTitle>
                <CardDescription>Detailed time distribution by category</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {analytics?.categories?.map((cat, i) => {
                    const icons: Record<string, string> = {
                      work: '💼',
                      social: '💬',
                      entertainment: '🎬',
                      research: '📚',
                      shopping: '🛒',
                      other: '🌐'
                    }

                    return (
                      <div key={i} className="bg-slate-700/50 rounded-xl p-4 text-center">
                        <div className="text-3xl mb-2">{icons[cat.category || 'other'] || '🌐'}</div>
                        <div className="text-lg font-bold text-white">{formatDuration(cat.duration)}</div>
                        <div className="text-sm text-slate-400 capitalize">{cat.category || 'Other'}</div>
                        <div className="text-xs text-slate-500 mt-1">{cat.count} activities</div>
                      </div>
                    )
                  })}
                  {(!analytics?.categories || analytics.categories.length === 0) && (
                    <div className="col-span-full text-center text-slate-500 py-8">
                      No category data available
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Sessions Tab */}
          <TabsContent value="sessions">
            <Card className="bg-slate-800/50 border-slate-700/50">
              <CardHeader>
                <CardTitle className="text-white">Recent Sessions</CardTitle>
                <CardDescription>Your browsing history</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {sessions.map((session) => (
                    <div key={session.id} className="bg-slate-700/50 rounded-xl p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-medium text-white">{session.title || 'Untitled Session'}</h4>
                          <p className="text-sm text-slate-400">{formatDate(session.startedAt)}</p>
                        </div>
                        <Badge variant="outline" className="border-slate-600 text-slate-300">
                          {session._count?.activities || 0} activities
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-slate-400">
                        <span className="flex items-center gap-1">
                          <Activity className="w-4 h-4" />
                          {session._count?.activities || 0} pages
                        </span>
                        <span className="flex items-center gap-1">
                          <Camera className="w-4 h-4" />
                          {session._count?.screenshots || 0} screenshots
                        </span>
                        {session.endedAt && (
                          <span className="text-slate-500">
                            Duration: {formatDuration((new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                  {sessions.length === 0 && (
                    <div className="text-center text-slate-500 py-8">
                      No sessions recorded yet
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Extension Info */}
        <Card className="mt-8 bg-slate-800/50 border-slate-700/50">
          <CardHeader>
            <CardTitle className="text-white">Chrome Extension</CardTitle>
            <CardDescription>Install EyeFlow to start tracking</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center flex-shrink-0">
                <Eye className="w-8 h-8 text-slate-900" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-white mb-1">EyeFlow Visual AI Agent</h4>
                <p className="text-sm text-slate-400 mb-3">
                  Track your browsing activity, capture screenshots, and get AI-powered insights about your online behavior.
                </p>
                <div className="flex gap-2">
                  <Button className="bg-emerald-500 hover:bg-emerald-600 text-white">
                    Install Extension
                  </Button>
                  <Button variant="outline" className="border-slate-600 hover:bg-slate-700 text-slate-300">
                    View Documentation
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
