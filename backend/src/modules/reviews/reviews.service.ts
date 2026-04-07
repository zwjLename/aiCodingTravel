import { Injectable, NotFoundException, ForbiddenException, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(@Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient) {}

  async create(createReviewDto: CreateReviewDto, userId: string) {
    const supabase = this.supabase;

    const { data, error } = await supabase
      .from('reviews')
      .insert({
        user_id: userId,
        attraction_id: createReviewDto.attractionId,
        trip_id: createReviewDto.tripId,
        rating: createReviewDto.rating,
        content: createReviewDto.content,
        images: createReviewDto.images || [],
        visit_date: createReviewDto.visitDate,
        visit_duration: createReviewDto.visitDuration,
        travel_companion: createReviewDto.travelCompanion,
        is_guide: createReviewDto.isGuide || false,
        status: 'active',
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create review: ${error.message}`);
    }

    // 更新景点评分
    await this.updateAttractionRating(createReviewDto.attractionId);

    return {
      success: true,
      data,
    };
  }

  async findAll(options: { attractionId?: string; userId?: string; page: number; limit: number }) {
    const supabase = this.supabase;
    const { attractionId, userId, page, limit } = options;

    let dbQuery = supabase
      .from('reviews')
      .select(`
        *,
        user:profiles(username, avatar_url),
        attraction:attractions(name, city)
      `, { count: 'exact' })
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (attractionId) {
      dbQuery = dbQuery.eq('attraction_id', attractionId);
    }

    if (userId) {
      dbQuery = dbQuery.eq('user_id', userId);
    }

    const { data, error, count } = await dbQuery;

    if (error) {
      throw new Error(`Failed to fetch reviews: ${error.message}`);
    }

    return {
      success: true,
      data: {
        items: data,
        total: count,
        page,
        limit,
      },
    };
  }

  async findOne(id: string) {
    const supabase = this.supabase;

    const { data, error } = await supabase
      .from('reviews')
      .select(`
        *,
        user:profiles(username, avatar_url),
        attraction:attractions(*)
      `)
      .eq('id', id)
      .eq('status', 'active')
      .single();

    if (error || !data) {
      throw new NotFoundException('评论不存在');
    }

    return {
      success: true,
      data,
    };
  }

  async update(id: string, userId: string, updateReviewDto: UpdateReviewDto) {
    const supabase = this.supabase;

    // 检查评论所有权
    const { data: existingReview, error: checkError } = await supabase
      .from('reviews')
      .select('user_id, attraction_id')
      .eq('id', id)
      .single();

    if (checkError || !existingReview) {
      throw new NotFoundException('评论不存在');
    }

    if (existingReview.user_id !== userId) {
      throw new ForbiddenException('无权修改此评论');
    }

    const { data, error } = await supabase
      .from('reviews')
      .update({
        ...updateReviewDto,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update review: ${error.message}`);
    }

    // 如果更新了评分，重新计算景点评分
    if (updateReviewDto.rating) {
      await this.updateAttractionRating(existingReview.attraction_id);
    }

    return {
      success: true,
      data,
    };
  }

  async remove(id: string, userId: string) {
    const supabase = this.supabase;

    // 检查评论所有权
    const { data: existingReview, error: checkError } = await supabase
      .from('reviews')
      .select('user_id, attraction_id')
      .eq('id', id)
      .single();

    if (checkError || !existingReview) {
      throw new NotFoundException('评论不存在');
    }

    if (existingReview.user_id !== userId) {
      throw new ForbiddenException('无权删除此评论');
    }

    // 软删除
    const { error } = await supabase
      .from('reviews')
      .update({ status: 'deleted' })
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to delete review: ${error.message}`);
    }

    // 重新计算景点评分
    await this.updateAttractionRating(existingReview.attraction_id);

    return {
      success: true,
      message: '评论已删除',
    };
  }

  private async updateAttractionRating(attractionId: string) {
    const supabase = this.supabase;

    // 计算平均评分
    const { data: reviews, error } = await supabase
      .from('reviews')
      .select('rating')
      .eq('attraction_id', attractionId)
      .eq('status', 'active');

    if (error) {
      console.error('Failed to calculate rating:', error);
      return;
    }

    const ratings = reviews?.map(r => r.rating) || [];
    const avgRating = ratings.length > 0
      ? ratings.reduce((a, b) => a + b, 0) / ratings.length
      : 0;

    // 更新景点评分
    await supabase
      .from('attractions')
      .update({
        rating: Math.round(avgRating * 10) / 10,
        review_count: ratings.length,
      })
      .eq('id', attractionId);
  }
}
