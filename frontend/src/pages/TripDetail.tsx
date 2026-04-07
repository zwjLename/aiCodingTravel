import { useEffect, useMemo, useRef, useState } from 'react'
import AMapLoader from '@amap/amap-jsapi-loader'
import { useParams } from 'react-router-dom'
import { MapPin, Calendar, Clock, Car, Footprints, Bike, Bus, Train, Cloud, Sun, CloudRain, Loader2, Route } from 'lucide-react'
import { useTripDetail } from '@/hooks/useTrips'
import { formatDate, getDayOfWeek, getDaysBetween } from '@/utils/date'
import type { TripAttraction } from '@/types'

const transportIcons: Record<string, React.ReactNode> = {
  '步行': <Footprints className="w-4 h-4" />,
  '公交': <Bus className="w-4 h-4" />,
  '地铁': <Train className="w-4 h-4" />,
  '出租车': <Car className="w-4 h-4" />,
  '共享单车': <Bike className="w-4 h-4" />,
  '自驾': <Car className="w-4 h-4" />,
}

const weatherIcons: Record<string, React.ReactNode> = {
  '晴': <Sun className="w-5 h-5 text-yellow-500" />,
  '多云': <Cloud className="w-5 h-5 text-gray-500" />,
  '阴': <Cloud className="w-5 h-5 text-gray-600" />,
  '雨': <CloudRain className="w-5 h-5 text-blue-500" />,
  '雪': <CloudRain className="w-5 h-5 text-blue-300" />,
  '小雨': <CloudRain className="w-5 h-5 text-blue-500" />,
}

const routeColors = ['#0ea5e9', '#10b981', '#f97316', '#8b5cf6', '#ef4444']

function hasCoordinate(attr: TripAttraction) {
  return typeof attr.attraction.longitude === 'number' && typeof attr.attraction.latitude === 'number'
}

export default function TripDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: itinerary, isLoading, error } = useTripDetail(id || '')
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<any>(null)
  const [mapError, setMapError] = useState<string | null>(null)
  const [isMapLoading, setIsMapLoading] = useState(false)

  const trip = itinerary?.trip
  const attractions = itinerary?.attractions ?? []
  const transports = itinerary?.transports ?? []
  const weatherForecasts = itinerary?.weatherForecasts ?? []
  const totalDays = trip ? getDaysBetween(trip.start_date, trip.end_date) : 0
  const amapKey = import.meta.env.VITE_AMAP_KEY
  const hasMapKey = Boolean(amapKey && amapKey !== 'your_amap_key_here')

  const attractionsByDay: Record<number, TripAttraction[]> = {}
  attractions.forEach((attr: TripAttraction) => {
    if (!attractionsByDay[attr.day_number]) {
      attractionsByDay[attr.day_number] = []
    }
    attractionsByDay[attr.day_number].push(attr)
  })

  Object.keys(attractionsByDay).forEach((day) => {
    attractionsByDay[Number(day)].sort((a, b) => a.order_index - b.order_index)
  })

  const mapAttractions = useMemo(
    () =>
      attractions
        .filter(hasCoordinate)
        .sort((a, b) => {
          if (a.day_number === b.day_number) {
            return a.order_index - b.order_index
          }
          return a.day_number - b.day_number
        }),
    [attractions]
  )

  const transportMap = useMemo(
    () => new Map(transports.map((item) => [item.from_attraction_id, item])),
    [transports]
  )

  const dayRouteMeta = useMemo(() => {
    return Array.from({ length: totalDays }, (_, index) => {
      const day = index + 1
      return {
        day,
        color: routeColors[index % routeColors.length],
        count: mapAttractions.filter((item) => item.day_number === day).length,
      }
    }).filter((item) => item.count > 0)
  }, [mapAttractions, totalDays])

  useEffect(() => {
    if (!trip) {
      return
    }

    if (!mapContainerRef.current) {
      return
    }

    if (!hasMapKey) {
      setMapError('未检测到可用的 VITE_AMAP_KEY，地图暂时无法加载。')
      return
    }

    if (mapAttractions.length === 0) {
      setMapError('当前行程缺少可用坐标，暂时无法绘制地图线路。')
      return
    }

    let cancelled = false

    const initMap = async () => {
      setIsMapLoading(true)
      setMapError(null)

      try {
        const AMap = await AMapLoader.load({
          key: amapKey,
          version: '2.0',
          plugins: ['AMap.Scale', 'AMap.ToolBar'],
        })

        if (cancelled || !mapContainerRef.current) {
          return
        }

        if (mapInstanceRef.current) {
          mapInstanceRef.current.destroy()
        }

        const map = new AMap.Map(mapContainerRef.current, {
          viewMode: '2D',
          zoom: 12,
          center: [mapAttractions[0].attraction.longitude, mapAttractions[0].attraction.latitude],
        })

        map.addControl(new AMap.Scale())
        map.addControl(new AMap.ToolBar())

        const infoWindow = new AMap.InfoWindow({
          offset: new AMap.Pixel(0, -28),
        })
        const overlays: any[] = []
        const groupedByDay = new Map<number, TripAttraction[]>()

        mapAttractions.forEach((item) => {
          if (!groupedByDay.has(item.day_number)) {
            groupedByDay.set(item.day_number, [])
          }
          groupedByDay.get(item.day_number)?.push(item)
        })

        mapAttractions.forEach((item, index) => {
          const marker = new AMap.Marker({
            position: [item.attraction.longitude, item.attraction.latitude],
            anchor: 'bottom-center',
            content: `
              <div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${routeColors[(item.day_number - 1) % routeColors.length]};color:#fff;font-size:12px;font-weight:700;box-shadow:0 8px 16px rgba(15,23,42,0.2);border:2px solid #fff;">
                ${item.day_number}-${item.order_index + 1}
              </div>
            `,
            title: item.attraction.name,
          })

          marker.on('click', () => {
            infoWindow.setContent(`
              <div style="min-width:220px;padding:4px 2px;">
                <div style="font-size:14px;font-weight:700;color:#111827;">${item.attraction.name}</div>
                <div style="margin-top:6px;font-size:12px;color:#4b5563;">第${item.day_number}天 ${item.start_time || ''} - ${item.end_time || ''}</div>
                <div style="margin-top:6px;font-size:12px;color:#6b7280;line-height:1.6;">${item.recommendation_reason}</div>
              </div>
            `)
            infoWindow.open(map, [item.attraction.longitude, item.attraction.latitude])
          })

          overlays.push(marker)

          if (index === 0) {
            infoWindow.setContent(`
              <div style="min-width:220px;padding:4px 2px;">
                <div style="font-size:14px;font-weight:700;color:#111827;">${item.attraction.name}</div>
                <div style="margin-top:6px;font-size:12px;color:#4b5563;">第${item.day_number}天 ${item.start_time || ''} - ${item.end_time || ''}</div>
                <div style="margin-top:6px;font-size:12px;color:#6b7280;line-height:1.6;">${item.recommendation_reason}</div>
              </div>
            `)
            infoWindow.open(map, [item.attraction.longitude, item.attraction.latitude])
          }
        })

        groupedByDay.forEach((items, dayNumber) => {
          const path = items
            .sort((a, b) => a.order_index - b.order_index)
            .map((item) => [item.attraction.longitude!, item.attraction.latitude!])

          if (path.length < 2) {
            return
          }

          const polyline = new AMap.Polyline({
            path,
            strokeColor: routeColors[(dayNumber - 1) % routeColors.length],
            strokeWeight: 5,
            strokeOpacity: 0.85,
            showDir: true,
            lineJoin: 'round',
            lineCap: 'round',
          })

          overlays.push(polyline)
        })

        map.add(overlays)
        map.setFitView(overlays, false, [60, 60, 60, 60])
        mapInstanceRef.current = map
      } catch (err) {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : '地图加载失败，请检查高德 Key 配置。')
        }
      } finally {
        if (!cancelled) {
          setIsMapLoading(false)
        }
      }
    }

    initMap()

    return () => {
      cancelled = true
      if (mapInstanceRef.current) {
        mapInstanceRef.current.destroy()
        mapInstanceRef.current = null
      }
    }
  }, [amapKey, hasMapKey, mapAttractions, trip])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error || !trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600">加载行程详情失败</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{trip.destination}</h1>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {formatDate(trip.start_date)} - {formatDate(trip.end_date)}
                </span>
                <span>共{totalDays}天</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {trip.travel_styles.map((style: string) => (
                  <span
                    key={style}
                    className="px-2 py-1 bg-primary/10 text-primary rounded text-xs"
                  >
                    {style}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">线路地图</h2>
              <p className="text-sm text-gray-500 mt-1">地图会按每天的景点顺序绘制点位和路线</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {dayRouteMeta.map((item) => (
                <span
                  key={item.day}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gray-50 text-xs text-gray-600"
                >
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  第{item.day}天
                </span>
              ))}
            </div>
          </div>

          <div className="relative rounded-xl overflow-hidden border border-gray-100 bg-gray-50">
            <div ref={mapContainerRef} className="h-[380px] w-full" />
            {isMapLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  正在加载地图...
                </div>
              </div>
            )}
            {mapError && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/90">
                <div className="max-w-md text-center px-6">
                  <p className="text-sm font-medium text-gray-800">{mapError}</p>
                  <p className="text-xs text-gray-500 mt-2">
                    请在前端环境变量中配置 VITE_AMAP_KEY，并确保景点包含经纬度信息。
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {Array.from({ length: totalDays }, (_, i) => i + 1).map((day) => (
            <div key={day} className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  第{day}天
                  <span className="text-sm font-normal text-gray-500 ml-2">
                    {getDayOfWeek(trip.start_date, day - 1)}
                  </span>
                </h2>
                {weatherForecasts[day - 1] && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    {weatherIcons[weatherForecasts[day - 1].weather_data.textDay] || <Cloud className="w-5 h-5" />}
                    <span>{weatherForecasts[day - 1].weather_data.textDay}</span>
                    <span className="text-gray-400">
                      {weatherForecasts[day - 1].weather_data.tempMin}°C - {weatherForecasts[day - 1].weather_data.tempMax}°C
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {attractionsByDay[day]?.map((attr: TripAttraction, index: number) => (
                  <div key={attr.id}>
                    <div className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div
                          className="w-8 h-8 rounded-full text-white flex items-center justify-center text-sm font-medium"
                          style={{ backgroundColor: routeColors[(day - 1) % routeColors.length] }}
                        >
                          {index + 1}
                        </div>
                        {index < (attractionsByDay[day]?.length || 0) - 1 && (
                          <div className="w-0.5 h-full bg-gray-200 my-2" />
                        )}
                      </div>
                      <div className="flex-1 pb-6">
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="font-semibold text-gray-900">{attr.attraction.name}</h3>
                          {attr.start_time && attr.end_time && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs">
                              <Route className="w-3 h-3" />
                              {attr.start_time} - {attr.end_time}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{attr.recommendation_reason}</p>
                        <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            建议停留 {attr.planned_duration} 分钟
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            {attr.attraction.category}
                          </span>
                          {typeof attr.attraction.longitude === 'number' && typeof attr.attraction.latitude === 'number' && (
                            <span className="text-xs text-gray-400">
                              {attr.attraction.longitude.toFixed(4)}, {attr.attraction.latitude.toFixed(4)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {index < (attractionsByDay[day]?.length || 0) - 1 && (
                      <div className="flex gap-4 ml-4">
                        <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 px-3 py-2 rounded-lg">
                          {transportIcons[transportMap.get(attr.attraction_id)?.transport_type || '步行']}
                          <span>
                            {transportMap.get(attr.attraction_id)?.transport_type || '步行'} ({transportMap.get(attr.attraction_id)?.duration || 15}分钟)
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
