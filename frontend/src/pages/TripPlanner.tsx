import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Calendar, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTripStore } from '@/stores/tripStore'
import { useCreateTrip, useGenerateItinerary } from '@/hooks/useTrips'
import type { TravelStyle } from '@/types'
import { format, addDays } from 'date-fns'

const travelStyles: { value: TravelStyle; label: string; emoji: string }[] = [
  { value: '冷门小众', label: '冷门小众', emoji: '🏔️' },
  { value: 'citywalk', label: 'Citywalk', emoji: '🚶' },
  { value: '特种兵打卡', label: '特种兵打卡', emoji: '📸' },
  { value: '美食探索', label: '美食探索', emoji: '🍜' },
  { value: '文化历史', label: '文化历史', emoji: '🏛️' },
  { value: '自然风光', label: '自然风光', emoji: '🌲' },
  { value: '亲子游', label: '亲子游', emoji: '👨‍👩‍👧‍👦' },
  { value: '情侣浪漫', label: '情侣浪漫', emoji: '💕' },
  { value: '摄影打卡', label: '摄影打卡', emoji: '📷' },
  { value: '休闲度假', label: '休闲度假', emoji: '🏖️' },
]

export default function TripPlannerPage() {
  const navigate = useNavigate()
  const { tripInput, setDestination, setDates, toggleTravelStyle, setBudgetLevel, setNotes } = useTripStore()
  const createTrip = useCreateTrip()
  const generateItinerary = useGenerateItinerary()
  const [isGenerating, setIsGenerating] = useState(false)

  const handleSubmit = async () => {
    if (!tripInput.destination || !tripInput.start_date || !tripInput.end_date) {
      return
    }

    try {
      setIsGenerating(true)
      const trip = await createTrip.mutateAsync(tripInput)
      await generateItinerary.mutateAsync(trip.id)
      navigate(`/trip/${trip.id}`)
    } catch (error) {
      console.error('Failed to create trip:', error)
    } finally {
      setIsGenerating(false)
    }
  }

  const minDate = format(new Date(), 'yyyy-MM-dd')
  const maxDate = format(addDays(new Date(), 365), 'yyyy-MM-dd')

  const isFormValid =
    tripInput.destination &&
    tripInput.start_date &&
    tripInput.end_date &&
    tripInput.travel_styles.length > 0

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">规划您的旅程</h1>
          <p className="text-gray-600">填写以下信息，AI将为您生成个性化行程</p>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-8 space-y-8">
          {/* Destination */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              目的地 <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                value={tripInput.destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                placeholder="请输入城市或景点名称，如：杭州、丽江、三亚"
              />
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                开始日期 <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={tripInput.start_date}
                  onChange={(e) => {
                    const startDate = e.target.value
                    setDates(startDate, tripInput.end_date && tripInput.end_date < startDate ? '' : tripInput.end_date)
                  }}
                  className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                结束日期 <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="date"
                  min={tripInput.start_date || minDate}
                  max={maxDate}
                  value={tripInput.end_date}
                  onChange={(e) => setDates(tripInput.start_date, e.target.value)}
                  disabled={!tripInput.start_date}
                  className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary disabled:bg-gray-100"
                />
              </div>
            </div>
          </div>

          {/* Travel Styles */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              旅行风格 <span className="text-red-500">*</span>
              <span className="text-gray-400 font-normal ml-2">（至少选择一项）</span>
            </label>
            <div className="flex flex-wrap gap-3">
              {travelStyles.map((style) => (
                <button
                  key={style.value}
                  onClick={() => toggleTravelStyle(style.value)}
                  className={`px-4 py-2 rounded-full border-2 transition-all ${
                    tripInput.travel_styles.includes(style.value)
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-gray-200 hover:border-primary/50 text-gray-700'
                  }`}
                >
                  <span className="mr-1">{style.emoji}</span>
                  {style.label}
                </button>
              ))}
            </div>
          </div>

          {/* Budget Level */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              预算等级
            </label>
            <div className="flex gap-4">
              {(['经济', '舒适', '豪华'] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setBudgetLevel(level)}
                  className={`flex-1 py-3 rounded-lg border-2 transition-all ${
                    tripInput.budget_level === level
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-gray-200 hover:border-primary/50 text-gray-700'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              备注需求
            </label>
            <textarea
              value={tripInput.notes || ''}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
              placeholder="如有特殊需求请在此说明，如：带老人小孩、不想爬山、喜欢美食等"
            />
          </div>

          {/* Submit Button */}
          <div className="pt-4">
            <Button
              onClick={handleSubmit}
              disabled={!isFormValid || isGenerating}
              className="w-full py-4 text-lg"
            >
              {!isGenerating && <Sparkles className="w-5 h-5 mr-2" />}
              {isGenerating ? '正在生成行程...' : '生成行程规划'}
            </Button>
            {!isFormValid && (
              <p className="mt-2 text-sm text-gray-500 text-center">
                请填写所有必填项（目的地、日期、旅行风格）
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
