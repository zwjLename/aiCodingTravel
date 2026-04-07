# 天气缓存自动更新机制

## 架构设计

```
┌─────────────────────────────────────────────────────────────────┐
│                         客户端请求                               │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Express后端API层                              │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  WeatherService                                         │   │
│  │  1. 优先读取缓存                                         │   │
│  │  2. 缓存未命中/过期 → 调用API                            │   │
│  │  3. 保存新数据到缓存                                     │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────┬───────────────────────────────────────┘
                          │
              ┌───────────┴───────────┐
              │                       │
              ▼                       ▼
┌─────────────────────┐    ┌─────────────────────┐
│   Supabase数据库     │    │   和风天气API        │
│  ┌───────────────┐  │    │                     │
│  │ weather_cache │  │    │  - 7天预报          │
│  │ 表            │  │    │  - 实时天气         │
│  └───────────────┘  │    │  - 灾害预警         │
└─────────────────────┘    └─────────────────────┘
         ▲
         │
         │ 定时同步
         │
┌─────────────────────┐
│  Supabase Edge      │
│  Function           │
│  (weather-sync)     │
│                     │
│  - 每小时自动执行    │
│  - 批量更新缓存      │
│  - 智能更新策略      │
└─────────────────────┘
```

## 自动更新策略

### 1. 多级缓存机制

| 层级 | 存储位置 | 有效期 | 用途 |
|------|----------|--------|------|
| L1 | 内存（可选Redis） | 5分钟 | 高频访问数据 |
| L2 | Supabase数据库 | 2小时 | 主要缓存层 |
| L3 | 第三方API | 实时 | 数据源 |

### 2. 更新触发条件

- **定时更新**: Edge Function每小时自动执行
- **手动触发**: 用户点击刷新按钮
- **预加载**: 生成行程时批量获取
- **过期回源**: 缓存过期时自动调用API

### 3. 容错机制

- API调用失败时返回过期缓存（容忍24小时）
- 记录失败日志，便于排查
- 限流保护，避免触发API限制

## 部署配置

### 1. 环境变量

```bash
# 后端.env
QWEATHER_KEY=your_qweather_key
QWEATHER_PUBLIC_ID=your_public_id  # 商业版需要

# Supabase Edge Function Secrets
supabase secrets set QWEATHER_KEY=your_qweather_key
supabase secrets set QWEATHER_PUBLIC_ID=your_public_id
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

### 2. 定时任务配置

```bash
# 使用Supabase Cron或外部定时任务触发
# 每小时执行一次

# 方式1: Supabase Cron (需要pg_cron扩展)
SELECT cron.schedule(
  'weather-sync-hourly',
  '0 * * * *',
  $$ SELECT net.http_post(
    url:='https://your-project.supabase.co/functions/v1/weather-sync',
    headers:='{"Authorization": "Bearer YOUR_ANON_KEY"}'::jsonb
  ) $$
);

# 方式2: 使用外部定时任务（如GitHub Actions、Vercel Cron）
```

### 3. 部署Edge Function

```bash
# 部署天气同步函数
supabase functions deploy weather-sync

# 设置环境变量
supabase secrets set --env-file ./supabase/.env
```

## API端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/weather/:cityCode/:date` | GET | 获取指定日期天气 |
| `/api/weather/trip/:tripId` | GET | 获取行程期间天气预报 |
| `/api/weather/sync` | POST | 手动触发同步 |
| `/api/weather/cache/stats` | GET | 缓存统计信息 |

## 使用示例

### 获取天气数据

```typescript
// 前端调用示例
const getWeather = async (cityCode: string, date: string) => {
  const response = await fetch(`/api/weather/${cityCode}/${date}`);
  const { data } = await response.json();
  
  console.log(data);
  // {
  //   cityCode: "101010100",
  //   forecastDate: "2024-01-15",
  //   tempMax: 8,
  //   tempMin: -2,
  //   weatherDay: "晴",
  //   weatherNight: "多云",
  //   isCached: true  // 标识是否来自缓存
  // }
};
```

### 行程生成时预加载

```typescript
// 后端行程生成服务
class TripGenerationService {
  async generateTrip(params: TripParams) {
    // 1. 预加载天气数据
    const dates = this.getDateRange(params.startDate, params.endDate);
    const weatherData = await weatherService.preloadWeatherData(
      params.cityCode, 
      dates
    );
    
    // 2. 根据天气调整行程
    const optimizedItinerary = this.optimizeByWeather(
      baseItinerary,
      weatherData
    );
    
    return optimizedItinerary;
  }
}
```

## 监控与维护

### 1. 监控指标

- 缓存命中率
- API调用次数
- 平均响应时间
- 错误率

### 2. 清理策略

- 自动清理3天前的过期数据
- 定期归档历史数据
- 监控表空间使用情况

### 3. 日志记录

```typescript
// 关键操作日志
{
  "timestamp": "2024-01-15T10:30:00Z",
  "action": "weather_cache_miss",
  "cityCode": "101010100",
  "date": "2024-01-20",
  "source": "api",
  "responseTime": 245
}
```

## 成本优化

### 免费版和风天气限制
- 每日1000次请求
- 支持7天预报

### 优化策略
1. 合理设置缓存时间（2小时）
2. 批量预加载而非实时查询
3. 只缓存用户实际需要的数据
4. 使用Edge Function集中管理调用

按上述设计，支持1000日活用户，每人每天查看3个行程，每个行程7天天气，理论最大调用量：
- 日调用量: 1000 × 3 × 7 = 21,000次
- 实际调用量: 约500次（缓存命中率95%+）
