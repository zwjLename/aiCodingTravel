import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import configuration from './config/configuration';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { TripsModule } from './modules/trips/trips.module';
import { AttractionsModule } from './modules/attractions/attractions.module';
import { WeatherModule } from './modules/weather/weather.module';
import { RoutesModule } from './modules/routes/routes.module';
import { ReviewsModule } from './modules/reviews/reviews.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    ScheduleModule.forRoot(),
    AuthModule,
    UsersModule,
    TripsModule,
    AttractionsModule,
    WeatherModule,
    RoutesModule,
    ReviewsModule,
  ],
})
export class AppModule {}
