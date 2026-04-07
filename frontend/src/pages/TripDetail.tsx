import { useEffect, useMemo, useRef, useState } from 'react'
import AMapLoader from '@amap/amap-jsapi-loader'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { MapPin, Calendar, Clock, Car, Footprints, Bike, Bus, Train, Cloud, Sun, CloudRain, Loader2, Route, X, ArrowRight } from 'lucide-react'
import { routesApi, type PlannedRouteDetail } from '@/api/routes'
import { useTripDetail } from '@/hooks/useTrips'
import { formatDate, getDayOfWeek, getDaysBetween } from '@/utils/date'
import type { TripAttraction, Transport } from '@/types'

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

function formatDistance(distance?: number) {
  if (typeof distance !== 'number') {
    return '—'
  }
  if (distance >= 1000) {
    return `${(distance / 1000).toFixed(1)}km`
  }
  return `${distance}m`
}

function getStationGroups(step: {
  transportType?: string
  stations?: string[]
}) {
  const stations = step.stations || []

  if (stations.length === 0) {
    if (step.transportType === '地铁') {
      return [
        {
          label: '起点站',
          stations: ['起点站待确认'],
          color: 'bg-emerald-500',
        },
        {
          label: '终点站',
          stations: ['终点站待确认'],
          color: 'bg-rose-500',
        },
      ]
    }

    if (step.transportType === '公交') {
      return [
        {
          label: '途经站点',
          stations: ['站点待确认'],
          color: 'bg-gray-400',
        },
      ]
    }

    return []
  }

  if (step.transportType !== '地铁') {
    return [
      {
        label: '途经站点',
        stations,
        color: 'bg-gray-400',
      },
    ]
  }

  if (stations.length === 1) {
    return [
      {
        label: '起点站',
        stations,
        color: 'bg-emerald-500',
      },
    ]
  }

  const groups = [
    {
      label: '起点站',
      stations: [stations[0]],
      color: 'bg-emerald-500',
    },
  ]

  if (stations.length > 2) {
    groups.push({
      label: '换乘/途经站',
      stations: stations.slice(1, -1),
      color: 'bg-amber-500',
    })
  }

  groups.push({
    label: '终点站',
    stations: [stations[stations.length - 1]],
    color: 'bg-rose-500',
  })

  return groups
}

type SelectedRoute = {
  transport: Transport
  from: TripAttraction
  to: TripAttraction
}

type RouteModeOption = {
  mode: 'walk' | 'riding' | 'transfer' | 'drive'
  label: string
  icon: React.ReactNode
}

const routeModeOptions: RouteModeOption[] = [
  { mode: 'walk', label: '步行', icon: <Footprints className="w-4 h-4" /> },
  { mode: 'riding', label: '骑行', icon: <Bike className="w-4 h-4" /> },
  { mode: 'transfer', label: '公交/地铁', icon: <Train className="w-4 h-4" /> },
  { mode: 'drive', label: '驾车', icon: <Car className="w-4 h-4" /> },
]

function getRecommendedRouteMode(transportType?: string): 'walk' | 'riding' | 'transfer' | 'drive' {
  switch (transportType) {
    case '地铁':
    case '公交':
      return 'transfer'
    case '共享单车':
      return 'riding'
    case '自驾':
    case '出租车':
      return 'drive'
    default:
      return 'walk'
  }
}

function applyRouteDetailToTransport(baseTransport: Transport, detail?: PlannedRouteDetail): Transport {
  if (!detail) {
    return baseTransport
  }

  return {
    ...baseTransport,
    transport_type: (detail.transportType as Transport['transport_type']) || baseTransport.transport_type,
    transport_name: detail.transportName || baseTransport.transport_name,
    duration: detail.duration || baseTransport.duration,
    distance: detail.distance || baseTransport.distance,
    cost: detail.cost,
    route_details: {
      path: detail.path?.points as Array<[number, number]> | undefined,
      points: detail.path?.points as Array<[number, number]> | undefined,
      transportName: detail.transportName,
      lineNames: detail.lineNames,
      isEstimated: detail.isEstimated,
      steps: detail.steps?.map((step) => ({
        instruction: step.instruction,
        distance: step.distance,
        duration: step.duration,
        transportType: step.transportType,
        lineName: step.lineName,
        stations: step.stations,
        path: step.path as Array<[number, number]> | undefined,
      })),
    },
  }
}

export default function TripDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: itinerary, isLoading, error } = useTripDetail(id || '')
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<any>(null)
  const [mapError, setMapError] = useState<string | null>(null)
  const [isMapLoading, setIsMapLoading] = useState(false)
  const [selectedRoute, setSelectedRoute] = useState<SelectedRoute | null>(null)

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

  const attractionMap = useMemo(
    () => new Map(attractions.map((item) => [item.attraction_id, item])),
    [attractions]
  )

  const routeQueryEnabled =
    !!trip &&
    transports.some((item) => {
      const from = attractionMap.get(item.from_attraction_id)
      const to = attractionMap.get(item.to_attraction_id)
      return from && to && hasCoordinate(from) && hasCoordinate(to)
    })

  const [selectedRouteMode, setSelectedRouteMode] = useState<
    'walk' | 'riding' | 'transfer' | 'drive'
  >('transfer')

  const recommendedRouteMode = selectedRoute
    ? getRecommendedRouteMode(selectedRoute.transport.transport_type)
    : 'transfer'

  useEffect(() => {
    if (selectedRoute) {
      setSelectedRouteMode(getRecommendedRouteMode(selectedRoute.transport.transport_type))
    }
  }, [selectedRoute])

  const { data: selectedRouteOptions, isLoading: isRouteOptionsLoading } = useQuery({
    queryKey: [
      'selected-route-options',
      trip?.id,
      selectedRoute?.transport.id,
      selectedRoute?.from.attraction_id,
      selectedRoute?.to.attraction_id,
    ],
    enabled:
      !!trip &&
      !!selectedRoute &&
      hasCoordinate(selectedRoute.from) &&
      hasCoordinate(selectedRoute.to),
    queryFn: async () => {
      if (!selectedRoute) {
        return new Map<RouteModeOption['mode'], PlannedRouteDetail>()
      }

      const entries = await Promise.all(
        routeModeOptions.map(async (option) => {
          const detail = await routesApi.planRoute({
            fromLat: selectedRoute.from.attraction.latitude!,
            fromLng: selectedRoute.from.attraction.longitude!,
            toLat: selectedRoute.to.attraction.latitude!,
            toLng: selectedRoute.to.attraction.longitude!,
            mode: option.mode,
            city: trip?.destination,
          })

          return [option.mode, detail] as const
        })
      )

      return new Map(entries)
    },
  })

  const displayedSelectedRoute = useMemo(() => {
    if (!selectedRoute) {
      return null
    }

    return {
      ...selectedRoute,
      transport: applyRouteDetailToTransport(
        selectedRoute.transport,
        selectedRouteOptions?.get(selectedRouteMode)
      ),
    }
  }, [selectedRoute, selectedRouteMode, selectedRouteOptions])

  const { data: routeDetailsMap } = useQuery({
    queryKey: [
      'trip-route-details',
      trip?.id,
      transports.map((item) => item.id).join(','),
    ],
    enabled: routeQueryEnabled,
    queryFn: async () => {
      const entries = await Promise.all(
        transports.map(async (item) => {
          const from = attractionMap.get(item.from_attraction_id)
          const to = attractionMap.get(item.to_attraction_id)

          if (!from || !to || !hasCoordinate(from) || !hasCoordinate(to)) {
            return [item.id, null] as const
          }

          try {
            const detail = await routesApi.planRoute({
              fromLat: from.attraction.latitude!,
              fromLng: from.attraction.longitude!,
              toLat: to.attraction.latitude!,
              toLng: to.attraction.longitude!,
              mode: getRecommendedRouteMode(item.transport_type),
              city: trip?.destination,
            })

            return [item.id, detail] as const
          } catch {
            return [item.id, null] as const
          }
        })
      )

      return new Map(entries)
    },
  })

  const enrichedTransports = useMemo<Transport[]>(() => {
    return transports.map((item) =>
      applyRouteDetailToTransport(item, routeDetailsMap?.get(item.id) || undefined)
    )
  }, [routeDetailsMap, transports])

  const enrichedTransportMap = useMemo(
    () => new Map(enrichedTransports.map((item) => [item.from_attraction_id, item])),
    [enrichedTransports]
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
          const dayTransportPaths = enrichedTransports
            .filter((transport) => {
              const fromAttraction = attractionMap.get(transport.from_attraction_id)
              return fromAttraction?.day_number === dayNumber
            })
            .map((transport) => transport.route_details?.points || transport.route_details?.path || [])
            .filter((path) => path.length >= 2)

          if (dayTransportPaths.length > 0) {
            dayTransportPaths.forEach((path) => {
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
            return
          }

          const fallbackPath = items
            .sort((a, b) => a.order_index - b.order_index)
            .map((item) => [item.attraction.longitude!, item.attraction.latitude!])

          if (fallbackPath.length < 2) {
            return
          }

          const polyline = new AMap.Polyline({
            path: fallbackPath,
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
  }, [amapKey, attractionMap, enrichedTransports, hasMapKey, mapAttractions, trip])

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
                        <button
                          type="button"
                          onClick={() => {
                            const transport = enrichedTransportMap.get(attr.attraction_id)
                            if (!transport) {
                              return
                            }
                            const from = attractionMap.get(transport.from_attraction_id)
                            const to = attractionMap.get(transport.to_attraction_id)
                            if (!from || !to) {
                              return
                            }
                            setSelectedRouteMode(getRecommendedRouteMode(transport.transport_type))
                            setSelectedRoute({ transport, from, to })
                          }}
                          className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                          {transportIcons[enrichedTransportMap.get(attr.attraction_id)?.transport_type || '步行']}
                          <span>
                            {enrichedTransportMap.get(attr.attraction_id)?.transport_name ||
                              enrichedTransportMap.get(attr.attraction_id)?.transport_type ||
                              '步行'}
                          </span>
                        </button>
                        {enrichedTransportMap.get(attr.attraction_id)?.route_details?.lineNames?.length ? (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {enrichedTransportMap.get(attr.attraction_id)?.route_details?.lineNames?.map((lineName) => (
                              <span
                                key={lineName}
                                className="px-2 py-1 rounded-full bg-white border border-gray-200 text-xs text-gray-600"
                              >
                                {lineName}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        {enrichedTransportMap.get(attr.attraction_id)?.route_details?.steps?.length ? (
                          <div className="mt-2 rounded-lg bg-white/70 px-3 py-2 border border-gray-100">
                            <div className="space-y-1.5">
                              {enrichedTransportMap
                                .get(attr.attraction_id)
                                ?.route_details?.steps?.slice(0, 4)
                                .map((step, stepIndex) => (
                                  <div key={`${step.instruction}-${stepIndex}`} className="text-xs text-gray-500 leading-5">
                                    {step.transportType ? `${step.transportType}：` : ''}
                                    {step.lineName ? `${step.lineName} · ` : ''}
                                    {step.instruction}
                                  </div>
                                ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedRoute && displayedSelectedRoute && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            onClick={() => setSelectedRoute(null)}
          />
          <div className="relative w-full sm:max-w-3xl bg-white rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <span className="truncate">{displayedSelectedRoute.from.attraction.name}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                  <span className="truncate">{displayedSelectedRoute.to.attraction.name}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="text-base font-semibold text-gray-900">
                    {displayedSelectedRoute.transport.transport_name || displayedSelectedRoute.transport.transport_type || '路线详情'}
                  </span>
                  {displayedSelectedRoute.transport.route_details?.isEstimated ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs">估算</span>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoute(null)}
                className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            <div className="p-5">
              <div className="flex flex-wrap gap-2">
                {routeModeOptions.map((option) => (
                  (() => {
                    const optionDetail = selectedRouteOptions?.get(option.mode)
                    const isActive = selectedRouteMode === option.mode
                    const isRecommended = recommendedRouteMode === option.mode

                    return (
                  <button
                    key={option.mode}
                    type="button"
                    onClick={() => setSelectedRouteMode(option.mode)}
                    className={`flex flex-col items-start gap-1 px-3 py-2 rounded-2xl border text-sm transition-colors min-w-[110px] ${
                      isActive
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {option.icon}
                      <span>{option.label}</span>
                      {isRecommended ? (
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${isActive ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>
                          推荐
                        </span>
                      ) : null}
                    </div>
                    <div className={`text-xs ${isActive ? 'text-primary-foreground/85' : 'text-gray-500'}`}>
                      {optionDetail ? `${formatDistance(optionDetail.distance)} · ${typeof optionDetail.cost === 'number' ? `¥${optionDetail.cost}` : '免费'}` : isRouteOptionsLoading ? '加载中...' : '—'}
                    </div>
                  </button>
                    )
                  })()
                ))}
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                {displayedSelectedRoute.transport.route_details?.lineNames?.map((lineName) => (
                  <span
                    key={lineName}
                    className="px-2.5 py-1 rounded-full bg-gray-50 border border-gray-200 text-xs text-gray-700"
                  >
                    {lineName}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                <div className="rounded-xl bg-gray-50 px-3 py-2">
                  <div className="text-xs text-gray-500">距离</div>
                  <div className="text-sm font-medium text-gray-900 mt-0.5">
                    {formatDistance(displayedSelectedRoute.transport.distance)}
                  </div>
                </div>
                <div className="rounded-xl bg-gray-50 px-3 py-2">
                  <div className="text-xs text-gray-500">费用</div>
                  <div className="text-sm font-medium text-gray-900 mt-0.5">
                    {typeof displayedSelectedRoute.transport.cost === 'number' ? `¥${displayedSelectedRoute.transport.cost}` : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-gray-50 px-3 py-2">
                  <div className="text-xs text-gray-500">方式</div>
                  <div className="text-sm font-medium text-gray-900 mt-0.5">{displayedSelectedRoute.transport.transport_type}</div>
                </div>
              </div>

              <div className="mt-4">
                <div className="text-sm font-semibold text-gray-900">路线指引</div>
                <div className="mt-2 max-h-[320px] overflow-auto rounded-xl border border-gray-100 bg-white">
                  {!(displayedSelectedRoute.transport.route_details?.steps || []).length ? (
                    <div className="px-4 py-3 text-sm text-gray-500">暂无路线指引</div>
                  ) : (
                    <div className="px-4 py-3">
                      <div className="space-y-4">
                        {(displayedSelectedRoute.transport.route_details?.steps || []).map((step, stepIndex) => (
                          <div key={`${step.instruction}-${stepIndex}`} className="flex gap-3">
                            <div className="flex flex-col items-center">
                              <div className="w-8 h-8 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center text-xs text-gray-600">
                                {step.transportType?.slice(0, 1) || '行'}
                              </div>
                              {stepIndex < (displayedSelectedRoute.transport.route_details?.steps || []).length - 1 ? (
                                <div className="w-px flex-1 bg-gray-200 mt-2" />
                              ) : null}
                            </div>
                            <div className="flex-1 pb-2">
                              <div className="flex flex-wrap items-center gap-2">
                                {step.transportType ? (
                                  <span className="px-2 py-0.5 rounded-full bg-gray-50 text-xs text-gray-600 border border-gray-200">
                                    {step.transportType}
                                  </span>
                                ) : null}
                                {step.lineName ? (
                                  <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs">
                                    {step.lineName}
                                  </span>
                                ) : null}
                                <span className="text-xs text-gray-400">{formatDistance(step.distance)}</span>
                              </div>
                              <div className="mt-1 text-sm text-gray-800 leading-6">{step.instruction}</div>

                              {step.stations?.length ? (
                                <div className="mt-3 rounded-xl bg-gray-50 border border-gray-100 px-3 py-3">
                                  <div className="space-y-3">
                                    {getStationGroups(step).map((group) => (
                                      <div key={group.label}>
                                        <div className="text-xs font-medium text-gray-700">{group.label}</div>
                                        <div className="mt-2 space-y-2">
                                          {group.stations.map((station, stationIndex) => (
                                            <div key={`${group.label}-${station}-${stationIndex}`} className="flex items-start gap-2">
                                              <div className="flex flex-col items-center pt-1">
                                                <div className={`w-2.5 h-2.5 rounded-full ${group.color}`} />
                                                {stationIndex < group.stations.length - 1 ? (
                                                  <div className="w-px flex-1 bg-gray-200 mt-1" />
                                                ) : null}
                                              </div>
                                              <div className="text-sm text-gray-700 leading-5">{station}</div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
