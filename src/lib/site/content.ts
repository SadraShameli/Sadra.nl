import type { AppRoute } from '~/lib/i18n/AppRoute';
import type { MessageKey } from '~/lib/i18n/Translator';

import { FeaturedProjectId } from './featuredProject';
import { HomeSectionId } from './homeSections';
import { routes } from './routes';

export enum HeroMode {
    Engineer = 'engineer',
    Trader = 'trader',
}

export enum ToolTicker {
    Checklist = '$CHKL',
    Lifting = '$LIFT',
    PropCalculator = '$PROP',
}

export interface EmphasisHeading {
    readonly before: string;
    readonly emphasis: string;
    readonly stacked?: boolean;
}

export type ExternalUrl = `https://${string}`;

export interface PortfolioProject {
    readonly id: FeaturedProjectId;
    readonly lineKey: MessageKey<'navigation'>;
    readonly section?: HomeSectionId;
    readonly titleKey: MessageKey<'navigation'>;
    readonly url?: ExternalUrl;
}

export interface LoopingVideo {
    readonly poster: string;
    readonly src: string;
}

export interface SiteTool {
    readonly descriptionKey: MessageKey<'navigation'>;
    readonly href: AppRoute;
    readonly shortTitleKey: MessageKey<'navigation'>;
    readonly ticker: ToolTicker;
}

export type SocialProfile = {
    platform: string;
    title: string;
    url: ExternalUrl;
};

type SiteData = {
    email: string;
    manifest: SiteManifest;
    metaTitle: string;
    profiles: SocialProfile[];
    socialLinks: SocialProfile[];
};

type SiteManifest = {
    name: string;
    shortName: string;
};

export const GITHUB_PROFILE_URL = 'https://github.com/SadraShameli';
export const SITE_OWNER_NAME = 'Sadra Shameli';

export const siteContent: SiteData = {
    email: 'sadra.shameli1@gmail.com',
    manifest: {
        name: SITE_OWNER_NAME,
        shortName: 'Sadra',
    },
    metaTitle: SITE_OWNER_NAME,
    profiles: [
        {
            platform: 'youtube',
            title: 'Youtube',
            url: 'https://youtube.com/@sadrashameli',
        },
        {
            platform: 'github',
            title: 'Github',
            url: GITHUB_PROFILE_URL,
        },
        {
            platform: 'whatsapp',
            title: 'WhatsApp',
            url: 'https://wa.me/+31685156033',
        },
        {
            platform: 'instagram',
            title: 'Instagram',
            url: 'https://www.instagram.com/sadra_shml/',
        },
    ],
    socialLinks: [
        {
            platform: 'instagram',
            title: 'Instagram',
            url: 'https://www.instagram.com/sadra_shml/',
        },
        {
            platform: 'youtube',
            title: 'YouTube',
            url: 'https://youtube.com/@sadrashameli',
        },
    ],
};

class UnknownSiteToolError extends Error {
    constructor(ticker: ToolTicker) {
        super(`No site tool is registered for ${ticker}`);
        this.name = 'UnknownSiteToolError';
    }
}

export function siteTool(ticker: ToolTicker): SiteTool {
    const tool = siteTools.find((entry) => entry.ticker === ticker);
    if (tool === undefined) throw new UnknownSiteToolError(ticker);
    return tool;
}

export const siteTools: readonly SiteTool[] = [
    {
        descriptionKey: 'siteTools.propCalculator.description',
        href: routes.propCalculator.index,
        shortTitleKey: 'siteTools.propCalculator.shortTitle',
        ticker: ToolTicker.PropCalculator,
    },
    {
        descriptionKey: 'siteTools.checklist.description',
        href: routes.tradeChecklist.index,
        shortTitleKey: 'siteTools.checklist.shortTitle',
        ticker: ToolTicker.Checklist,
    },
    {
        descriptionKey: 'siteTools.lifting.description',
        href: routes.lifting.index,
        shortTitleKey: 'siteTools.lifting.shortTitle',
        ticker: ToolTicker.Lifting,
    },
];

export const portfolioProjects: readonly PortfolioProject[] = [
    {
        id: FeaturedProjectId.TradingBot,
        lineKey: 'projectLines.tradingBot',
        titleKey: 'projects.tradingBot',
        url: 'https://tradingbot.sadra.nl',
    },
    {
        id: FeaturedProjectId.ShiftPilot,
        lineKey: 'projectLines.shiftPilot',
        titleKey: 'projects.shiftPilot',
        url: 'https://shiftpilot.sadra.nl',
    },
    {
        id: FeaturedProjectId.IranBook,
        lineKey: 'projectLines.iranBook',
        titleKey: 'projects.iranBook',
        url: 'https://book.sadra.nl',
    },
    {
        id: FeaturedProjectId.MinoMarkt,
        lineKey: 'projectLines.minoMarkt',
        titleKey: 'projects.minoMarkt',
        url: 'https://minomarkt.nl',
    },
    {
        id: FeaturedProjectId.SensorHub,
        lineKey: 'projectLines.sensorHub',
        section: HomeSectionId.SensorHub,
        titleKey: 'projects.sensorHub',
    },
    {
        id: FeaturedProjectId.ProjectAI,
        lineKey: 'projectLines.projectAi',
        titleKey: 'projects.projectAi',
    },
];
