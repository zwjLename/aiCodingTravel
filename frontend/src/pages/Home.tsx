import { useNavigate } from 'react-router-dom'
import { MapPin, Sparkles, Compass, Sun, Cloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/authStore'

const features = [
  {
    icon: Sparkles,
    title: 'AI智能规划',
    description: '基于大语言模型，为您生成个性化旅行路线',
  },
  {
    icon: Sun,
    title: '天气数据整合',
    description: '实时天气预报，帮您选择最佳出行时间',
  },
  {
    icon: Compass,
    title: '多种旅行风格',
    description: '冷门小众、Citywalk、特种兵打卡等多种风格可选',
  },
  {
    icon: Cloud,
    title: '交通路线规划',
    description: '智能推荐景点间交通方式，省时省力',
  },
]

const travelStyles = [
  '冷门小众',
  'Citywalk',
  '特种兵打卡',
  '美食探索',
  '文化历史',
  '自然风光',
  '亲子游',
  '情侣浪漫',
  '摄影打卡',
  '休闲度假',
]

export default function HomePage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()

  const handleStartPlanning = () => {
    if (isAuthenticated) {
      navigate('/planner')
    } else {
      navigate('/login')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      {/* Hero Section */}
      <section className="relative py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex justify-center mb-8">
            <div className="bg-primary p-4 rounded-2xl">
              <MapPin className="h-12 w-12 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 mb-6">
            智能旅行规划助手
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            输入目的地和旅行时间，AI 将为您生成个性化的旅行路线，
            <br />
            结合天气预报，让您的旅程更加完美
          </p>
          <Button
            size="lg"
            onClick={handleStartPlanning}
            className="text-lg px-8 py-6"
          >
            <Sparkles className="mr-2 h-5 w-5" />
            开始规划旅程
          </Button>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
            为什么选择我们
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="text-center p-6 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary mb-4">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600 text-sm">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Travel Styles Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
            支持的旅行风格
          </h2>
          <div className="flex flex-wrap justify-center gap-4">
            {travelStyles.map((style) => (
              <span
                key={style}
                className="px-6 py-3 bg-white rounded-full shadow-sm border border-gray-200 text-gray-700 font-medium hover:shadow-md hover:border-primary/50 transition-all cursor-default"
              >
                {style}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">准备好开始您的旅程了吗？</h2>
          <p className="text-lg opacity-90 mb-8">
            立即注册账户，体验智能旅行规划的魅力
          </p>
          <Button
            size="lg"
            variant="secondary"
            onClick={handleStartPlanning}
            className="text-lg px-8 py-6"
          >
            免费开始使用
          </Button>
        </div>
      </section>
    </div>
  )
}
