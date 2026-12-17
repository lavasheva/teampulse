import { Module } from '@nestjs/common'
import { BillingController } from './billing/billing.controller'
import { HealthController } from './health.controller'
import { PrismaService } from './prisma.service'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { AuthController } from './auth/auth.controller'
import { AuthService } from './auth/auth.service'
import { GitHubClient } from './auth/github.client'
import { SessionGuard } from './auth/session.guard'
import { WorkspaceController } from './workspace/workspace.controller'
import { WorkspaceService } from './workspace/workspace.service'
import { ClientService } from './workspace/client.service'
import { ClientController } from './workspace/client.controller'
import { WebhooksController } from './github/webhooks.controller'
import { RepositoriesController } from './github/repositories.controller'
import { GitHubAppClient } from './github/app.client'
import { DeliveryProcessor } from './github/delivery.processor'
import { EventsQueue } from './github/events.queue'
import { EventStore } from './github/event.store'
import { HistorySource } from './github/history.source'
import { HistoryService } from './github/history.service'
import { IdentitiesController } from './github/identities.controller'
import { AnalyticsInputService } from './analytics/input.service'
import { AccessService } from './workspace/access.service'
import { AccessController } from './workspace/access.controller'
import { ActivityController } from './workspace/activity.controller'
import { AnalyticsService } from './analytics/analytics.service'
import { AnalyticsController } from './analytics/analytics.controller'
import { AnalyticsQueue } from './analytics/analytics.queue'

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }])],
  controllers: [HealthController, BillingController, AuthController, WorkspaceController, ClientController, WebhooksController, RepositoriesController, IdentitiesController, AccessController, ActivityController, AnalyticsController],
  providers: [PrismaService, AuthService, GitHubClient, WorkspaceService, GitHubAppClient, DeliveryProcessor, EventsQueue,
    EventStore, HistorySource, HistoryService, ClientService, AnalyticsInputService, AccessService, AnalyticsService, AnalyticsQueue,
    { provide: APP_GUARD, useClass: ThrottlerGuard }, { provide: APP_GUARD, useClass: SessionGuard }],
})
export class AppModule {}
