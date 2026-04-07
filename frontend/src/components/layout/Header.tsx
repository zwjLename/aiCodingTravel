import { Link, useNavigate } from 'react-router-dom'
import { MapPin, User, LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useLogout } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'

export default function Header() {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuthStore()
  const { logout } = useLogout()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const navItems = [
    { label: '首页', href: '/' },
    { label: '规划行程', href: '/planner', requireAuth: true },
    { label: '我的行程', href: '/my-trips', requireAuth: true },
  ]

  const handleNavClick = (href: string, requireAuth?: boolean) => {
    if (requireAuth && !isAuthenticated) {
      navigate('/login')
      return
    }
    navigate(href)
    setIsMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-md">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <div className="bg-primary p-2 rounded-lg">
              <MapPin className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-primary">
              旅行规划
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            {navItems.map((item) => (
              <button
                key={item.href}
                onClick={() => handleNavClick(item.href, item.requireAuth)}
                className="text-sm font-medium text-gray-600 hover:text-primary transition-colors"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* User Actions */}
          <div className="hidden md:flex items-center space-x-4">
            {isAuthenticated ? (
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <User className="h-4 w-4" />
                  <span>{user?.nickname || user?.email?.split('@')[0] || '用户'}</span>
                </div>
                <button
                  onClick={logout}
                  className="flex items-center space-x-1 text-sm text-gray-600 hover:text-red-600 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>退出</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => navigate('/login')}
                  className="text-sm font-medium text-gray-600 hover:text-primary transition-colors"
                >
                  登录
                </button>
                <button
                  onClick={() => navigate('/register')}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors"
                >
                  注册
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? (
              <X className="h-6 w-6 text-gray-600" />
            ) : (
              <Menu className="h-6 w-6 text-gray-600" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <div
        className={cn(
          'md:hidden border-t bg-white',
          isMenuOpen ? 'block' : 'hidden'
        )}
      >
        <div className="container mx-auto px-4 py-4 space-y-4">
          {navItems.map((item) => (
            <button
              key={item.href}
              onClick={() => handleNavClick(item.href, item.requireAuth)}
              className="block w-full text-left py-2 text-sm font-medium text-gray-600 hover:text-primary"
            >
              {item.label}
            </button>
          ))}
          <div className="border-t pt-4">
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <User className="h-4 w-4" />
                  <span>{user?.nickname || user?.email?.split('@')[0] || '用户'}</span>
                </div>
                <button
                  onClick={logout}
                  className="flex items-center space-x-1 text-sm text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                  <span>退出登录</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  onClick={() => handleNavClick('/login')}
                  className="block w-full text-left py-2 text-sm font-medium text-gray-600"
                >
                  登录
                </button>
                <button
                  onClick={() => handleNavClick('/register')}
                  className="block w-full py-2 text-sm font-medium text-white bg-primary rounded-lg text-center"
                >
                  注册
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
