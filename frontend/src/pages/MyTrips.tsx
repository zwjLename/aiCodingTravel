import { useNavigate } from 'react-router-dom'
import { Calendar, MapPin, Trash2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMyTrips, useDeleteTrip } from '@/hooks/useTrips'
import { formatDate, getDaysBetween } from '@/utils/date'
import type { Trip } from '@/types'

function TripCard({ trip, onDelete }: { trip: Trip; onDelete: (id: string) => void }) {
  const navigate = useNavigate()
  const totalDays = getDaysBetween(trip.start_date, trip.end_date)

  const statusColors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-600',
    generating: 'bg-yellow-100 text-yellow-700',
    completed: 'bg-green-100 text-green-700',
    archived: 'bg-gray-100 text-gray-500',
  }

  const statusLabels: Record<string, string> = {
    draft: '草稿',
    generating: '生成中',
    completed: '已完成',
    archived: '已归档',
  }

  return (
    <div
      className="bg-white rounded-xl shadow-md hover:shadow-lg transition-shadow p-6 cursor-pointer group"
      onClick={() => navigate(`/trip/${trip.id}`)}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-xl font-semibold text-gray-900">{trip.destination}</h3>
            <span className={`px-2 py-0.5 rounded-full text-xs ${statusColors[trip.status]}`}>
              {statusLabels[trip.status]}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {formatDate(trip.start_date)} - {formatDate(trip.end_date)}
            </span>
            <span>共{totalDays}天</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {trip.travel_styles.slice(0, 3).map((style: string) => (
              <span
                key={style}
                className="px-2 py-1 bg-primary/10 text-primary rounded text-xs"
              >
                {style}
              </span>
            ))}
            {trip.travel_styles.length > 3 && (
              <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">
                +{trip.travel_styles.length - 3}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onDelete(trip.id)
          }}
          className="opacity-0 group-hover:opacity-100 p-2 text-gray-400 hover:text-red-600 transition-all"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
    </div>
  )
}

export default function MyTripsPage() {
  const navigate = useNavigate()
  const { data: trips, isLoading } = useMyTrips()
  const deleteTrip = useDeleteTrip()

  const handleDelete = (id: string) => {
    if (confirm('确定要删除这个行程吗？')) {
      deleteTrip.mutate(id)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">我的行程</h1>
            <p className="text-gray-600 mt-1">管理和查看您的所有旅行计划</p>
          </div>
          <Button onClick={() => navigate('/planner')}>
            <MapPin className="w-4 h-4 mr-2" />
            新建行程
          </Button>
        </div>

        {trips && trips.data.length > 0 ? (
          <div className="space-y-4">
            {trips.data.map((trip: Trip) => (
              <TripCard key={trip.id} trip={trip} onDelete={handleDelete} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-xl">
            <MapPin className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">还没有行程</h3>
            <p className="text-gray-600 mb-6">开始规划您的第一次旅行吧</p>
            <Button onClick={() => navigate('/planner')}>
              创建行程
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
