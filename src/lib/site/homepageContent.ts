import type { StaticImageData } from 'next/image';

import CoastalSunsetImage from '~/assets/images/gallery/coastal-sunset.jpg';
import EveningLoungeImage from '~/assets/images/gallery/evening-lounge.jpg';
import PorscheImage from '~/assets/images/gallery/porsche.jpg';
import RooftopTerraceImage from '~/assets/images/gallery/rooftop-terrace.jpg';
import SetupImage from '~/assets/images/gallery/setup.jpg';
import SpainChurchImage from '~/assets/images/gallery/spain-church.jpg';
import SpainPoolImage from '~/assets/images/gallery/spain-pool.jpg';
import SunnyBenchImage from '~/assets/images/gallery/sunny-bench.jpg';
import IranBookPreviewImage from '~/assets/images/portfolio/iran-book.webp';
import MinoMarktPreviewImage from '~/assets/images/portfolio/mino-markt.webp';
import ShiftPilotPreviewImage from '~/assets/images/portfolio/shift-pilot.webp';
import TradingBotPreviewImage from '~/assets/images/portfolio/trading-bot.webp';
import ProjectAIImage from '~/assets/images/projectai.jpg';
import SensorHubImage from '~/assets/images/units.jpg';

import {
    type LoopingVideo,
    type PortfolioProject,
    portfolioProjects,
} from './content';
import { FeaturedProjectId } from './featuredProject';

export enum PhotoId {
    Church = 'church',
    Coast = 'coast',
    Desk = 'desk',
    Evening = 'evening',
    Garage = 'garage',
    Outdoors = 'outdoors',
    Pool = 'pool',
    Rooftop = 'rooftop',
}

export enum SensorMetric {
    Humidity = 'humidity',
    Loudness = 'loudness',
    Temperature = 'temperature',
}

export interface FeaturedPortfolioProject extends PortfolioProject {
    readonly image: StaticImageData;
}

export interface GalleryPhoto {
    readonly id: PhotoId;
    readonly image: StaticImageData;
    readonly placeKey?: 'places.spain';
}

export interface SensorMetricUnit {
    readonly metric: SensorMetric;
    readonly unit: string;
}

type HomepageData = {
    readonly about: {
        readonly gallery: readonly GalleryPhoto[];
        readonly spotifyTrackId: string;
    };
    readonly recordings: {
        readonly decorVideo: LoopingVideo;
    };
    readonly sensorHub: {
        readonly metrics: readonly SensorMetricUnit[];
        readonly video: LoopingVideo;
    };
};

const PROJECT_IMAGES: Readonly<Record<FeaturedProjectId, StaticImageData>> = {
    [FeaturedProjectId.IranBook]: IranBookPreviewImage,
    [FeaturedProjectId.MinoMarkt]: MinoMarktPreviewImage,
    [FeaturedProjectId.ProjectAI]: ProjectAIImage,
    [FeaturedProjectId.SensorHub]: SensorHubImage,
    [FeaturedProjectId.ShiftPilot]: ShiftPilotPreviewImage,
    [FeaturedProjectId.TradingBot]: TradingBotPreviewImage,
};

export const homepageContent: HomepageData = {
    about: {
        gallery: [
            { id: PhotoId.Outdoors, image: SunnyBenchImage },
            { id: PhotoId.Rooftop, image: RooftopTerraceImage },
            { id: PhotoId.Coast, image: CoastalSunsetImage },
            { id: PhotoId.Evening, image: EveningLoungeImage },
            {
                id: PhotoId.Pool,
                image: SpainPoolImage,
                placeKey: 'places.spain',
            },
            {
                id: PhotoId.Church,
                image: SpainChurchImage,
                placeKey: 'places.spain',
            },
            { id: PhotoId.Garage, image: PorscheImage },
            { id: PhotoId.Desk, image: SetupImage },
        ],
        spotifyTrackId: '0BxE4FqsDD1Ot4YuBXwAPp',
    },
    recordings: {
        decorVideo: {
            poster: '/headphone-poster.webp',
            src: '/headphone.mp4',
        },
    },
    sensorHub: {
        metrics: [
            { metric: SensorMetric.Temperature, unit: '°C' },
            { metric: SensorMetric.Humidity, unit: '%RH' },
            { metric: SensorMetric.Loudness, unit: 'dB' },
        ],
        video: {
            poster: '/sensorUnit-poster.webp',
            src: '/sensorUnit.mp4',
        },
    },
};

export const featuredPortfolioProjects: readonly FeaturedPortfolioProject[] =
    portfolioProjects.map((project) => ({
        ...project,
        image: PROJECT_IMAGES[project.id],
    }));
