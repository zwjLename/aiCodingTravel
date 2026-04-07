-- ============================================
-- 旅行规划平台数据库表结构
-- ============================================

-- 启用UUID扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. 用户表 (使用Supabase Auth，此处存储额外信息)
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username VARCHAR(50) UNIQUE,
    avatar_url TEXT,
    bio TEXT,
    phone VARCHAR(20),
    preferred_travel_style TEXT[], -- 用户偏好的旅行风格
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS '用户扩展信息表';
COMMENT ON COLUMN public.profiles.preferred_travel_style IS '用户偏好的旅行风格数组，如["citywalk", "美食探索"]';

-- ============================================
-- 2. 行程表 (用户生成的旅行计划)
-- ============================================
CREATE TABLE IF NOT EXISTS public.trips (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    destination VARCHAR(100) NOT NULL,
    destination_code VARCHAR(50), -- 城市编码，用于天气查询
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    travel_styles TEXT[], -- 旅行风格，如["citywalk", "冷门小众"]
    total_budget DECIMAL(10, 2), -- 总预算
    traveler_count INTEGER DEFAULT 1, -- 出行人数
    cover_image TEXT, -- 行程封面图
    status VARCHAR(20) DEFAULT 'planning' CHECK (status IN ('planning', 'ongoing', 'completed', 'cancelled')),
    is_public BOOLEAN DEFAULT false, -- 是否公开分享
    view_count INTEGER DEFAULT 0, -- 浏览次数
    like_count INTEGER DEFAULT 0, -- 点赞数
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.trips IS '用户行程表';
COMMENT ON COLUMN public.trips.travel_styles IS '旅行风格数组';
COMMENT ON COLUMN public.trips.status IS '行程状态：planning-规划中, ongoing-进行中, completed-已完成, cancelled-已取消';

-- ============================================
-- 3. 景点表 (系统中的景点信息)
-- ============================================
CREATE TABLE IF NOT EXISTS public.attractions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    name_en VARCHAR(200), -- 英文名称
    description TEXT, -- 景点描述
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100), -- 区县
    address TEXT,
    longitude DECIMAL(10, 7), -- 经度
    latitude DECIMAL(10, 7), -- 纬度
    category VARCHAR(50), -- 景点类型：自然、人文、美食、购物等
    tags TEXT[], -- 标签，如["适合拍照", "亲子友好"]
    images TEXT[], -- 景点图片数组
    open_time TEXT, -- 开放时间
    ticket_price DECIMAL(10, 2), -- 门票价格
    duration INTEGER, -- 建议游玩时长（分钟）
    rating DECIMAL(2, 1) DEFAULT 0, -- 评分 0-5
    review_count INTEGER DEFAULT 0, -- 评价数量
    phone VARCHAR(50), -- 联系电话
    official_website TEXT, -- 官网
    is_recommended BOOLEAN DEFAULT false, -- 是否推荐
    popularity_score INTEGER DEFAULT 0, -- 热度分数
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.attractions IS '景点信息表';
COMMENT ON COLUMN public.attractions.category IS '景点类型：nature-自然, culture-人文, food-美食, shopping-购物, entertainment-娱乐';

-- ============================================
-- 4. 行程-景点关联表 (行程中的具体安排)
-- ============================================
CREATE TABLE IF NOT EXISTS public.trip_attractions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE,
    attraction_id UUID REFERENCES public.attractions(id) ON DELETE CASCADE,
    day_number INTEGER NOT NULL, -- 第几天
    order_index INTEGER NOT NULL, -- 当天顺序
    start_time TIME, -- 计划开始时间
    end_time TIME, -- 计划结束时间
    duration INTEGER, -- 停留时长（分钟）
    recommendation_reason TEXT, -- AI推荐理由
    user_notes TEXT, -- 用户备注
    actual_start_time TIMESTAMPTZ, -- 实际开始时间
    actual_end_time TIMESTAMPTZ, -- 实际结束时间
    status VARCHAR(20) DEFAULT 'planned' CHECK (status IN ('planned', 'visited', 'skipped')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.trip_attractions IS '行程景点关联表，记录每个行程中包含的景点及安排';

-- ============================================
-- 5. 交通行程表 (景点间的交通)
-- ============================================
CREATE TABLE IF NOT EXISTS public.transports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE,
    from_attraction_id UUID REFERENCES public.attractions(id) ON DELETE SET NULL,
    to_attraction_id UUID REFERENCES public.attractions(id) ON DELETE SET NULL,
    day_number INTEGER NOT NULL, -- 第几天
    transport_type VARCHAR(50) NOT NULL, -- 交通方式
    transport_name VARCHAR(100), -- 交通工具名称
    duration INTEGER, -- 预计耗时（分钟）
    distance DECIMAL(8, 2), -- 距离（公里）
    cost DECIMAL(10, 2), -- 费用
    route_details JSONB, -- 详细路线信息
    recommendation_reason TEXT, -- 推荐此交通方式的原因
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.transports IS '交通行程表，记录景点间的交通安排';
COMMENT ON COLUMN public.transports.transport_type IS '交通类型：walk-步行, subway-地铁, bus-公交, taxi-出租车, bike-骑行, car-自驾';
COMMENT ON COLUMN public.transports.route_details IS '存储详细路线信息的JSON字段';

-- ============================================
-- 6. 评论/攻略表 (用户对景点的评价)
-- ============================================
CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    attraction_id UUID REFERENCES public.attractions(id) ON DELETE CASCADE,
    trip_id UUID REFERENCES public.trips(id) ON DELETE SET NULL, -- 关联的行程（可选）
    rating INTEGER CHECK (rating >= 1 AND rating <= 5), -- 评分 1-5
    content TEXT NOT NULL, -- 评论内容
    images TEXT[], -- 评论图片
    visit_date DATE, -- 游览日期
    visit_duration INTEGER, -- 实际游览时长
    travel_companion VARCHAR(20), -- 同行人：solo-独自, couple-情侣, family-家庭, friends-朋友
    is_guide BOOLEAN DEFAULT false, -- 是否为攻略
    helpful_count INTEGER DEFAULT 0, -- 有用数
    is_verified BOOLEAN DEFAULT false, -- 是否验证过（去过该景点）
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'hidden', 'deleted')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.reviews IS '评论和攻略表';
COMMENT ON COLUMN public.reviews.is_guide IS '标记是否为详细攻略';

-- ============================================
-- 7. 天气缓存表 (减少API调用)
-- ============================================
CREATE TABLE IF NOT EXISTS public.weather_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_code VARCHAR(50) NOT NULL,
    forecast_date DATE NOT NULL,
    weather_data JSONB NOT NULL, -- 完整的天气数据
    fetched_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(city_code, forecast_date)
);

COMMENT ON TABLE public.weather_cache IS '天气数据缓存表';

-- ============================================
-- 8. 用户收藏表
-- ============================================
CREATE TABLE IF NOT EXISTS public.favorites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    attraction_id UUID REFERENCES public.attractions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, attraction_id)
);

COMMENT ON TABLE public.favorites IS '用户收藏景点表';

-- ============================================
-- 创建索引
-- ============================================

-- 行程表索引
CREATE INDEX idx_trips_user_id ON public.trips(user_id);
CREATE INDEX idx_trips_destination ON public.trips(destination);
CREATE INDEX idx_trips_status ON public.trips(status);
CREATE INDEX idx_trips_is_public ON public.trips(is_public) WHERE is_public = true;

-- 景点表索引
CREATE INDEX idx_attractions_city ON public.attractions(city);
CREATE INDEX idx_attractions_category ON public.attractions(category);
CREATE INDEX idx_attractions_rating ON public.attractions(rating DESC);
CREATE INDEX idx_attractions_location ON public.attractions(longitude, latitude);

-- 行程-景点关联表索引
CREATE INDEX idx_trip_attractions_trip_id ON public.trip_attractions(trip_id);
CREATE INDEX idx_trip_attractions_attraction_id ON public.trip_attractions(attraction_id);
CREATE INDEX idx_trip_attractions_day ON public.trip_attractions(trip_id, day_number);

-- 交通表索引
CREATE INDEX idx_transports_trip_id ON public.transports(trip_id);

-- 评论表索引
CREATE INDEX idx_reviews_attraction_id ON public.reviews(attraction_id);
CREATE INDEX idx_reviews_user_id ON public.reviews(user_id);
CREATE INDEX idx_reviews_is_guide ON public.reviews(is_guide) WHERE is_guide = true;
CREATE INDEX idx_reviews_rating ON public.reviews(rating DESC);

-- 天气缓存索引
CREATE INDEX idx_weather_cache_city_date ON public.weather_cache(city_code, forecast_date);

-- ============================================
-- 创建更新时间触发器函数
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为需要自动更新时间的表创建触发器
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_trips_updated_at BEFORE UPDATE ON public.trips
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attractions_updated_at BEFORE UPDATE ON public.attractions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_trip_attractions_updated_at BEFORE UPDATE ON public.trip_attractions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 启用行级安全策略 (RLS)
-- ============================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_attractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 创建访问策略
-- ============================================

-- profiles 表策略
CREATE POLICY "用户可查看所有公开资料" ON public.profiles
    FOR SELECT USING (true);

CREATE POLICY "用户只能修改自己的资料" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "用户可插入自己的资料" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- trips 表策略
CREATE POLICY "公开行程可查看" ON public.trips
    FOR SELECT USING (is_public = true OR auth.uid() = user_id);

CREATE POLICY "用户可管理自己的行程" ON public.trips
    FOR ALL USING (auth.uid() = user_id);

-- trip_attractions 表策略
CREATE POLICY "用户可查看公开行程的景点" ON public.trip_attractions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.trips t 
            WHERE t.id = trip_id AND (t.is_public = true OR t.user_id = auth.uid())
        )
    );

CREATE POLICY "用户可管理自己行程的景点" ON public.trip_attractions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.trips t 
            WHERE t.id = trip_id AND t.user_id = auth.uid()
        )
    );

-- transports 表策略
CREATE POLICY "用户可查看公开行程的交通" ON public.transports
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.trips t 
            WHERE t.id = trip_id AND (t.is_public = true OR t.user_id = auth.uid())
        )
    );

CREATE POLICY "用户可管理自己行程的交通" ON public.transports
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.trips t 
            WHERE t.id = trip_id AND t.user_id = auth.uid()
        )
    );

-- reviews 表策略
CREATE POLICY "所有活跃评论可查看" ON public.reviews
    FOR SELECT USING (status = 'active');

CREATE POLICY "用户可管理自己的评论" ON public.reviews
    FOR ALL USING (auth.uid() = user_id);

-- favorites 表策略
CREATE POLICY "用户可查看自己的收藏" ON public.favorites
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可管理自己的收藏" ON public.favorites
    FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- 创建视图
-- ============================================

-- 热门景点视图
CREATE OR REPLACE VIEW public.popular_attractions AS
SELECT 
    a.*,
    COUNT(DISTINCT r.id) as review_count_active,
    AVG(r.rating) as avg_rating
FROM public.attractions a
LEFT JOIN public.reviews r ON a.id = r.attraction_id AND r.status = 'active'
GROUP BY a.id
ORDER BY a.popularity_score DESC, avg_rating DESC NULLS LAST;

-- 用户行程详情视图
CREATE OR REPLACE VIEW public.trip_details AS
SELECT 
    t.*,
    p.username as creator_username,
    p.avatar_url as creator_avatar,
    COUNT(DISTINCT ta.id) as attraction_count,
    COUNT(DISTINCT r.id) as review_count
FROM public.trips t
LEFT JOIN public.profiles p ON t.user_id = p.id
LEFT JOIN public.trip_attractions ta ON t.id = ta.trip_id
LEFT JOIN public.reviews r ON t.id = r.trip_id AND r.status = 'active'
GROUP BY t.id, p.username, p.avatar_url;

-- ============================================
-- 插入示例数据
-- ============================================

-- 插入示例景点数据
INSERT INTO public.attractions (name, name_en, description, city, district, address, longitude, latitude, category, tags, images, open_time, ticket_price, duration, rating, is_recommended) VALUES
('故宫博物院', 'The Palace Museum', '中国明清两代的皇家宫殿，世界文化遗产', '北京', '东城区', '北京市东城区景山前街4号', 116.3974, 39.9163, 'culture', ARRAY['历史古迹', '世界遗产', '适合拍照'], ARRAY['https://example.com/gugong1.jpg'], '08:30-17:00', 60.00, 240, 4.9, true),
('天坛公园', 'Temple of Heaven', '明清两代皇帝祭天的场所', '北京', '东城区', '北京市东城区天坛东里甲1号', 116.4074, 39.8822, 'culture', ARRAY['历史古迹', '公园', '亲子友好'], ARRAY['https://example.com/tiantan1.jpg'], '06:00-22:00', 15.00, 180, 4.7, true),
('颐和园', 'Summer Palace', '中国清朝时期皇家园林', '北京', '海淀区', '北京市海淀区新建宫门路19号', 116.2755, 39.9999, 'culture', ARRAY['园林景观', '世界遗产', '适合拍照'], ARRAY['https://example.com/yiheyuan1.jpg'], '06:00-20:00', 30.00, 300, 4.8, true),
('南锣鼓巷', 'Nanluoguxiang', '北京最古老的街区之一，充满老北京风情', '北京', '东城区', '北京市东城区南锣鼓巷', 116.4031, 39.9372, 'culture', ARRAY['胡同', '美食', '购物'], ARRAY['https://example.com/nanluo1.jpg'], '全天开放', 0.00, 120, 4.5, true),
('798艺术区', '798 Art Zone', '原工厂区改造的艺术创意园区', '北京', '朝阳区', '北京市朝阳区酒仙桥路4号', 116.4975, 39.9851, 'culture', ARRAY['艺术', '适合拍照', '文艺青年'], ARRAY['https://example.com/7981.jpg'], '10:00-18:00', 0.00, 180, 4.6, true),
('三里屯太古里', 'Sanlitun Taikoo Li', '北京时尚潮流地标，购物餐饮娱乐中心', '北京', '朝阳区', '北京市朝阳区三里屯路19号', 116.4551, 39.9362, 'shopping', ARRAY['购物', '美食', '夜生活'], ARRAY['https://example.com/sanlitun1.jpg'], '10:00-22:00', 0.00, 180, 4.4, true),
('景山公园', 'Jingshan Park', '俯瞰故宫全景的最佳地点', '北京', '西城区', '北京市西城区景山西街44号', 116.3965, 39.9244, 'nature', ARRAY['观景', '公园', '适合拍照'], ARRAY['https://example.com/jingshan1.jpg'], '06:00-21:00', 2.00, 90, 4.7, true),
('北海公园', 'Beihai Park', '中国现存最古老、最完整的皇家园林之一', '北京', '西城区', '北京市西城区文津街1号', 116.3886, 39.9244, 'nature', ARRAY['园林景观', '划船', '休闲'], ARRAY['https://example.com/beihai1.jpg'], '06:00-21:00', 10.00, 150, 4.6, true),
('王府井大街', 'Wangfujing Street', '北京最著名的商业街', '北京', '东城区', '北京市东城区王府井大街', 116.4114, 39.9111, 'shopping', ARRAY['购物', '美食', '夜市'], ARRAY['https://example.com/wangfujing1.jpg'], '全天开放', 0.00, 120, 4.3, true),
('什刹海', 'Shichahai', '老北京风貌保存最完好的地区', '北京', '西城区', '北京市西城区什刹海', 116.3854, 39.9389, 'culture', ARRAY['胡同', '酒吧', '夜景'], ARRAY['https://example.com/shichahai1.jpg'], '全天开放', 0.00, 180, 4.5, true)
ON CONFLICT DO NOTHING;

-- ============================================
-- 授予权限
-- ============================================
GRANT SELECT ON public.attractions TO anon, authenticated;
GRANT SELECT ON public.popular_attractions TO anon, authenticated;
GRANT SELECT ON public.trip_details TO anon, authenticated;
