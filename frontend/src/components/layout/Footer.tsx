import { MapPin, Mail, Github } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="border-t bg-white">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className="bg-primary-600 p-1.5 rounded-lg">
                <MapPin className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold text-gray-900">旅行规划</span>
            </div>
            <p className="text-sm text-gray-500">
              基于AI和天气数据的智能旅行规划平台，为您生成最佳旅行路线
            </p>
          </div>

          {/* Links */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-4">快速链接</h3>
            <ul className="space-y-2">
              <li>
                <a href="/" className="text-sm text-gray-500 hover:text-primary-600">
                  首页
                </a>
              </li>
              <li>
                <a href="/planner" className="text-sm text-gray-500 hover:text-primary-600">
                  规划行程
                </a>
              </li>
              <li>
                <a href="/my-trips" className="text-sm text-gray-500 hover:text-primary-600">
                  我的行程
                </a>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-4">联系我们</h3>
            <div className="space-y-2">
              <a
                href="mailto:contact@travelplanner.com"
                className="flex items-center space-x-2 text-sm text-gray-500 hover:text-primary-600"
              >
                <Mail className="h-4 w-4" />
                <span>contact@travelplanner.com</span>
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-2 text-sm text-gray-500 hover:text-primary-600"
              >
                <Github className="h-4 w-4" />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t">
          <p className="text-center text-sm text-gray-400">
            &copy; {new Date().getFullYear()} 旅行规划平台. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
