import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { spokenName } from '~/components/ui/spokenName';
import { useText } from '~/lib/i18n/useText';
import { cn } from '~/lib/utilities';

import { PLAYBACK_SPEEDS, type PlaybackSpeed } from './types';

interface SpeedControlProperties {
    hasRecordings: boolean;
    onSpeedChange: (speed: PlaybackSpeed) => void;
    speed: PlaybackSpeed;
}

export function SpeedControl({
    hasRecordings,
    onSpeedChange,
    speed,
}: SpeedControlProperties) {
    const { format, t } = useText('sensorHub.player');
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={spokenName(t('speed'), format.multiple(speed))}
                className={cn(
                    'app-recording__speed',
                    'inline-flex h-11 min-w-14 items-center justify-center rounded-full border border-line-strong bg-transparent px-3.5 text-sm font-medium text-ink tabular-nums focus-camel transition hover:border-line-hover hover:bg-surface-high disabled:cursor-not-allowed disabled:opacity-40 lg:h-9 lg:text-xs',
                )}
                disabled={!hasRecordings}
            >
                {format.multiple(speed)}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="rounded-xl">
                <DropdownMenuRadioGroup
                    onValueChange={(v) =>
                        onSpeedChange(Number(v) as PlaybackSpeed)
                    }
                    value={String(speed)}
                >
                    {PLAYBACK_SPEEDS.map((s) => (
                        <DropdownMenuRadioItem key={s} value={String(s)}>
                            {format.multiple(s)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
