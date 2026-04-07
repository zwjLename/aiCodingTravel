import * as fs from 'fs';
import * as path from 'path';

// 读取frontend/.env.local文件
const loadEnvFromLocal = () => {
  const envLocalPath = path.resolve(process.cwd(), '../frontend/.env.local');
  
  if (!fs.existsSync(envLocalPath)) {
    console.warn('frontend/.env.local not found, using process.env');
    return {};
  }

  const envContent = fs.readFileSync(envLocalPath, 'utf-8');
  const envVars: Record<string, string> = {};

  envContent.split('\n').forEach((line) => {
    // 匹配 export KEY=value 或 export KEY="value" 格式
    const match = line.match(/^export\s+(\w+)=["']?(.+?)["']?$/);
    if (match) {
      envVars[match[1]] = match[2];
    }
  });

  return envVars;
};

const envLocal = loadEnvFromLocal();

export default () => ({
  port: parseInt(process.env.PORT, 10) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  // Supabase配置
  supabase: {
    url: envLocal.VITE_SUPABASE_URL || process.env.SUPABASE_URL,
    publishableKey: envLocal.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  },

  // 高德地图配置
  amap: {
    key: envLocal.AMAP_KEY || envLocal.VITE_AMAP_KEY || process.env.AMAP_KEY,
    securityConfig: envLocal.AMAP_SECURITY_CONFIG || process.env.AMAP_SECURITY_CONFIG,
  },

  // 和风天气配置
  qweather: {
    apiHost: envLocal.QWEATHER_API_HOST || process.env.QWEATHER_API_HOST,
    privateKeyPath: envLocal.QWEATHER_PRIVATE_KEY_PATH || process.env.QWEATHER_PRIVATE_KEY_PATH,
    publicKeyPath: envLocal.QWEATHER_PUBLIC_KEY_PATH || process.env.QWEATHER_PUBLIC_KEY_PATH,
  },

  // LLM配置 (SiliconFlow)
  llm: {
    baseUrl: envLocal.SILICONFLOW_BASE_URL || process.env.SILICONFLOW_BASE_URL,
    apiKey: envLocal.SILICONFLOW_API_KEY || process.env.SILICONFLOW_API_KEY,
    model: envLocal.SILICONFLOW_MODEL || process.env.SILICONFLOW_MODEL,
  },

  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET || 'travel-planner-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  // Redis配置
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB, 10) || 0,
  },
});
