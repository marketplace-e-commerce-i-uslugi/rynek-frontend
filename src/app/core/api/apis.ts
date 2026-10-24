import { inject, Injectable } from '@angular/core';
import { AnalyticsApi } from './analytics.api';
import { BookingApi } from './booking.api';
import { CartApi } from './cart.api';
import { CatalogApi } from './catalog.api';
import { ChannelApi } from './channel.api';
import { ChatApi } from './chat.api';
import { EngagementApi } from './engagement.api';
import { FeedApi } from './feed.api';
import { IdentityApi } from './identity.api';
import { MediaApi } from './media.api';
import { NotificationApi } from './notification.api';
import { OrderApi } from './order.api';
import { PaymentApi } from './payment.api';
import { SearchApi } from './search.api';
import { ShippingApi } from './shipping.api';
import { TiktokApi } from './tiktok.api';

/** Wszystkie klienty mikroserwisów w jednym miejscu — wygodne w ekranach korzystających z wielu serwisów. */
@Injectable({ providedIn: 'root' })
export class Apis {
  readonly identity = inject(IdentityApi);
  readonly channel = inject(ChannelApi);
  readonly catalog = inject(CatalogApi);
  readonly media = inject(MediaApi);
  readonly tiktok = inject(TiktokApi);
  readonly feed = inject(FeedApi);
  readonly search = inject(SearchApi);
  readonly engagement = inject(EngagementApi);
  readonly chat = inject(ChatApi);
  readonly cart = inject(CartApi);
  readonly order = inject(OrderApi);
  readonly payment = inject(PaymentApi);
  readonly booking = inject(BookingApi);
  readonly shipping = inject(ShippingApi);
  readonly notification = inject(NotificationApi);
  readonly analytics = inject(AnalyticsApi);
}
