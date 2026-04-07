// Supabase Edge Function: 天气数据同步服务
// 用于定时更新天气缓存，减少第三方API调用次数

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

interface WeatherData {
  cityCode: string
  forecastDate: string
  tempMax: number
  tempMin: number
  weatherDay: string
  weatherNight: string
  windDay: string
  windNight: string
  humidity: number
  pressure: number
  visibility: number
  uvIndex: number
  sunrise: string
  sunset: string
}

interface QWeatherResponse {
  code: string
  daily: Array<{
    fxDate: string
    tempMax: string
    tempMin: string
    textDay: string
    textNight: string
    windDirDay: string
    windScaleDay: string
    windDirNight: string
    windScaleNight: string
    humidity: string
    pressure: string
    vis: string
    uvIndex: string
    sunrise: string
    sunset: string
  }>
}

// 配置
const QWEATHER_KEY = Deno.env.get('QWEATHER_KEY') || ''
const QWEATHER_PUBLIC_ID = Deno.env.get('QWEATHER_PUBLIC_ID') || ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || ''
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''

// 和风天气API基础URL
const QWEATHER_API_URL = 'https://devapi.qweather.com/v7/weather/7d'

serve(async (req) => {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    
    // 获取请求参数
    const { cityCode, forceUpdate = false } = await req.json().catch(() => ({}))
    
    // 如果指定了城市编码，只更新该城市
    if (cityCode) {
      const result = await updateWeatherForCity(supabase, cityCode, forceUpdate)
      return new Response(
        JSON.stringify({ success: true, data: result }),
        { headers: { 'Content-Type': 'application/json' } }
      )
    }
    
    // 否则更新所有需要更新的城市
    const results = await updateAllWeather(supabase)
    return new Response(
      JSON.stringify({ success: true, data: results }),
      { headers: { 'Content-Type': 'application/json' } }
    )
    
  } catch (error) {
    console.error('Weather sync error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})

/**
 * 更新指定城市的天气数据
 */
async function updateWeatherForCity(
  supabase: any,
  cityCode: string,
  forceUpdate: boolean
): Promise<{ cityCode: string; updated: number; message: string }> {
  // 检查是否需要更新（缓存时间：2小时）
  if (!forceUpdate) {
    const { data: existing } = await supabase
      .from('weather_cache')
      .select('fetched_at')
      .eq('city_code', cityCode)
      .order('fetched_at', { ascending: false })
      .limit(1)
    
    if (existing && existing.length > 0) {
      const lastFetch = new Date(existing[0].fetched_at)
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000)
      
      if (lastFetch > twoHoursAgo) {
        return {
          cityCode,
          updated: 0,
          message: '缓存数据仍然有效，跳过更新'
        }
      }
    }
  }
  
  // 调用和风天气API
  const weatherData = await fetchWeatherFromAPI(cityCode)
  
  // 保存到数据库
  let updatedCount = 0
  for (const day of weatherData) {
    const { error } = await supabase
      .from('weather_cache')
      .upsert({
        city_code: cityCode,
        forecast_date: day.forecastDate,
        weather_data: day,
        fetched_at: new Date().toISOString()
      }, {
        onConflict: 'city_code,forecast_date'
      })
    
    if (error) {
      console.error(`Failed to save weather for ${cityCode} on ${day.forecastDate}:`, error)
    } else {
      updatedCount++
    }
  }
  
  return {
    cityCode,
    updated: updatedCount,
    message: `成功更新 ${updatedCount} 天天气数据`
  }
}

/**
 * 更新所有需要更新的城市天气
 */
async function updateAllWeather(supabase: any): Promise<Array<{ cityCode: string; updated: number; message: string }>> {
  // 获取所有行程中涉及的未来7天内需要天气数据的城市
  const { data: upcomingTrips } = await supabase
    .from('trips')
    .select('destination_code, start_date, end_date')
    .gte('end_date', new Date().toISOString().split('T')[0])
    .not('destination_code', 'is', null)
  
  // 去重获取城市编码列表
  const cityCodes = [...new Set(upcomingTrips?.map(t => t.destination_code) || [])]
  
  if (cityCodes.length === 0) {
    return [{ cityCode: '', updated: 0, message: '没有需要更新天气数据的城市' }]
  }
  
  // 批量更新每个城市的天气
  const results = []
  for (const cityCode of cityCodes) {
    const result = await updateWeatherForCity(supabase, cityCode, false)
    results.push(result)
    
    // 添加延迟避免API限流
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  
  return results
}

/**
 * 从和风天气API获取数据
 */
async function fetchWeatherFromAPI(cityCode: string): Promise<WeatherData[]> {
  const url = new URL(QWEATHER_API_URL)
  url.searchParams.append('location', cityCode)
  url.searchParams.append('key', QWEATHER_KEY)
  
  // 如果有Public ID，添加签名（商业版需要）
  if (QWEATHER_PUBLIC_ID) {
    const timestamp = Math.floor(Date.now() / 1000).toString()
    const signature = await generateSignature(cityCode, timestamp)
    url.searchParams.append('publicid', QWEATHER_PUBLIC_ID)
    url.searchParams.append('t', timestamp)
    url.searchParams.append('sign', signature)
  }
  
  const response = await fetch(url.toString())
  
  if (!response.ok) {
    throw new Error(`Weather API error: ${response.status} ${response.statusText}`)
  }
  
  const data: QWeatherResponse = await response.json()
  
  if (data.code !== '200') {
    throw new Error(`Weather API returned error code: ${data.code}`)
  }
  
  return data.daily.map(day => ({
    cityCode,
    forecastDate: day.fxDate,
    tempMax: parseFloat(day.tempMax),
    tempMin: parseFloat(day.tempMin),
    weatherDay: day.textDay,
    weatherNight: day.textNight,
    windDay: `${day.windDirDay} ${day.windScaleDay}级`,
    windNight: `${day.windDirNight} ${day.windScaleNight}级`,
    humidity: parseFloat(day.humidity),
    pressure: parseFloat(day.pressure),
    visibility: parseFloat(day.vis),
    uvIndex: parseInt(day.uvIndex),
    sunrise: day.sunrise,
    sunset: day.sunset
  }))
}

/**
 * 生成API签名（商业版需要）
 */
async function generateSignature(location: string, timestamp: string): Promise<string> {
  const message = `location=${location}&t=${timestamp}&publicid=${QWEATHER_PUBLIC_ID}`
  const encoder = new TextEncoder()
  const data = encoder.encode(message + QWEATHER_KEY)
  const hashBuffer = await crypto.subtle.digest('SHA-1', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}
