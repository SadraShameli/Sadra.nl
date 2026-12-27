'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { type CSSProperties, Fragment, useRef, useState } from 'react';

import type { DriveTimeline } from '~/lib/site/drive/driveTimeline';
import type { FeaturedPortfolioProject } from '~/lib/site/homepageContent';

import { useTitleReveal } from '~/app/[locale]/(app)/_components/home/chapter/useTitleReveal';
import { useLiveValue } from '~/app/[locale]/(app)/_components/home/useLiveValue';
import { HomeSectionLink } from '~/app/[locale]/(app)/_components/navigation/HomeSectionLink';
import { ProjectSiteLink } from '~/app/[locale]/(app)/_components/navigation/ProjectSiteLink';
import { RevealWord } from '~/components/RevealWord';
import { featuredProjectAnchor } from '~/lib/site/featuredProject';
import { LiveValue } from '~/lib/site/scroll/LiveValue';

export function ProjectStop({
    featured: { id, image, lineKey, section, titleKey, url },
    progress,
    stop,
    timeline,
}: {
    readonly featured: FeaturedPortfolioProject;
    readonly progress: LiveValue<number>;
    readonly stop: number;
    readonly timeline: DriveTimeline;
}) {
    const navigation = useTranslations('navigation');
    const t = useTranslations('site.home.projects');
    const atRest = timeline.textAt(stop, 0);
    const [textShare] = useState(() => new LiveValue(atRest));
    const text = useRef<HTMLDivElement>(null);
    const links = useRef<HTMLParagraphElement>(null);
    useLiveValue(textShare, (share) => {
        text.current?.style.setProperty('--stop-text', String(share));
        links.current?.style.setProperty(
            '--link-visibility',
            linkVisibility(share),
        );
    });
    useLiveValue(progress, (value) =>
        textShare.set(timeline.textAt(stop, value)),
    );
    const heading = useRef<HTMLDivElement>(null);
    useTitleReveal(heading, { share: textShare, text });
    const titleWords = navigation(titleKey).split(' ');

    return (
        <article
            className="drive__stop"
            data-last={stop === timeline.stops - 1}
            id={featuredProjectAnchor(id)}
        >
            <div className="drive__pin">
                <div
                    className="drive__text"
                    ref={text}
                    style={{ '--stop-text': atRest } as CSSProperties}
                >
                    <Image
                        alt={t(`${id}.alt`)}
                        className="drive__photo"
                        placeholder="blur"
                        sizes="(min-width: 768px) 40vw, 95vw"
                        src={image}
                    />
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col gap-4" ref={heading}>
                            <h3 className="m-0 type-display-page text-ink">
                                <StopWords words={titleWords} />
                            </h3>
                            <p className="drive__line m-0 text-base text-camel">
                                <StopWords
                                    firstIndex={titleWords.length}
                                    isEmphasis
                                    words={t(`${id}.role`).split(' ')}
                                />
                            </p>
                        </div>
                        <p className="drive__line m-0 max-w-80 type-body text-ink-soft wide-stage:max-w-72">
                            {navigation(lineKey)}
                        </p>
                        {section === undefined && url === undefined ? null : (
                            <p
                                className="drive__link m-0"
                                ref={links}
                                style={
                                    {
                                        '--link-visibility':
                                            linkVisibility(atRest),
                                    } as CSSProperties
                                }
                            >
                                {section === undefined ? null : (
                                    <HomeSectionLink
                                        className="inline-flex min-h-10 items-center rounded-sm text-base text-ink underline decoration-line-hover underline-offset-4 focus-camel hover:decoration-ink"
                                        section={section}
                                    >
                                        {t('lookInside')}
                                    </HomeSectionLink>
                                )}
                                {url === undefined ? null : (
                                    <ProjectSiteLink
                                        className="min-h-10 text-base"
                                        url={url}
                                    />
                                )}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
}

function linkVisibility(share: number): 'hidden' | 'visible' {
    return share === 0 ? 'hidden' : 'visible';
}

function StopWords({
    firstIndex = 0,
    isEmphasis = false,
    words,
}: {
    readonly firstIndex?: number;
    readonly isEmphasis?: boolean;
    readonly words: readonly string[];
}) {
    return words.map((word, index) => (
        <Fragment key={index}>
            {index === 0 ? null : ' '}
            <RevealWord index={firstIndex + index} isEmphasis={isEmphasis}>
                {word}
            </RevealWord>
        </Fragment>
    ));
}
