import { Injectable, UnauthorizedException, ConflictException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SupabaseClient } from '@supabase/supabase-js';
import { RegisterDto, LoginDto, AuthResponseDto } from './dto/auth.dto';

// 开发模式下的模拟用户存储
const mockUsers: Map<string, any> = new Map();

// 预设测试账号
const TEST_USER = {
  id: 'mock-test-user-001',
  email: 'test@example.com',
  password: '123456',
  nickname: '测试用户',
  avatarUrl: null,
  createdAt: new Date().toISOString(),
};

// 初始化测试账号
mockUsers.set(TEST_USER.email, TEST_USER);

@Injectable()
export class AuthService {
  private readonly isMockMode: boolean;

  constructor(
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
    private readonly jwtService: JwtService,
  ) {
    // 检查是否使用 mock Supabase 客户端
    this.isMockMode = !process.env.SUPABASE_URL || process.env.SUPABASE_URL === 'your_supabase_url';
    if (this.isMockMode) {
      console.log('AuthService running in MOCK mode - using local user storage');
    }
  }

  async register(registerDto: RegisterDto): Promise<AuthResponseDto> {
    if (this.isMockMode) {
      return this.mockRegister(registerDto);
    }
    return this.realRegister(registerDto);
  }

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    if (this.isMockMode) {
      return this.mockLogin(loginDto);
    }
    return this.realLogin(loginDto);
  }

  // 模拟注册
  private async mockRegister(registerDto: RegisterDto): Promise<AuthResponseDto> {
    const { email, password, nickname } = registerDto;

    // 检查用户是否已存在
    if (mockUsers.has(email)) {
      throw new ConflictException('用户已存在');
    }

    // 创建模拟用户
    const userId = `mock-${Date.now()}`;
    const user = {
      id: userId,
      email,
      password, // 注意：实际应用中需要哈希处理
      nickname: nickname || email.split('@')[0],
      avatarUrl: null,
      createdAt: new Date().toISOString(),
    };

    mockUsers.set(email, user);

    const token = await this.generateToken(userId, email);

    return {
      success: true,
      data: {
        user: {
          id: userId,
          email,
          nickname: user.nickname,
          avatarUrl: null,
        },
        token,
      },
    };
  }

  // 模拟登录
  private async mockLogin(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;

    const user = mockUsers.get(email);

    if (!user || user.password !== password) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    const token = await this.generateToken(user.id, email);

    return {
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          nickname: user.nickname,
          avatarUrl: user.avatarUrl,
        },
        token,
      },
    };
  }

  // 真实注册（Supabase）
  private async realRegister(registerDto: RegisterDto): Promise<AuthResponseDto> {
    const supabase = this.supabase;

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: registerDto.email,
      password: registerDto.password,
    });

    if (authError) {
      if (authError.message.includes('already registered')) {
        throw new ConflictException('用户已存在');
      }
      throw new UnauthorizedException(authError.message);
    }

    // 创建用户扩展信息
    if (authData.user) {
      await supabase.from('profiles').insert({
        id: authData.user.id,
        username: registerDto.nickname || registerDto.email.split('@')[0],
        preferred_travel_style: [],
      });
    }

    const token = await this.generateToken(authData.user.id, authData.user.email);

    return {
      success: true,
      data: {
        user: {
          id: authData.user.id,
          email: authData.user.email,
          nickname: registerDto.nickname,
        },
        token,
      },
    };
  }

  // 真实登录（Supabase）
  private async realLogin(loginDto: LoginDto): Promise<AuthResponseDto> {
    const supabase = this.supabase;

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: loginDto.email,
      password: loginDto.password,
    });

    if (authError) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    // 获取用户扩展信息
    const { data: profile } = await supabase
      .from('profiles')
      .select('username, avatar_url')
      .eq('id', authData.user.id)
      .single();

    const token = await this.generateToken(authData.user.id, authData.user.email);

    return {
      success: true,
      data: {
        user: {
          id: authData.user.id,
          email: authData.user.email,
          nickname: profile?.username,
          avatarUrl: profile?.avatar_url,
        },
        token,
      },
    };
  }

  private async generateToken(userId: string, email: string): Promise<string> {
    const payload = { sub: userId, email };
    return this.jwtService.sign(payload);
  }
}
