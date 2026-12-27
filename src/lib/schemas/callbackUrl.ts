import { z } from 'zod';

import type { AppRoute } from '~/lib/i18n/AppRoute';

import { CALLBACK_URL_MAX_LENGTH } from '~/lib/site/privateRoutes';
import { isSameOriginRoute, SAME_ORIGIN_MESSAGE } from '~/lib/site/routes';

export const callbackUrlSchema = z
    .custom<AppRoute>(isSameOriginRoute, SAME_ORIGIN_MESSAGE)
    .refine(
        (route) => route.length <= CALLBACK_URL_MAX_LENGTH,
        'Callback URL is too long',
    );
