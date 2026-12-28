import {
    type RefObject,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { isAbortError } from '~/lib/abort';

import { GetRandom, GetRecordingURL } from './helpers';
import type { PlaybackSpeed, RecordingSummary } from './types';

const PRESSED_BY_SPACE = 'a, button';
const MOVED_BY_ARROWS = '[role="slider"]';

interface UseAudioPlayerProperties {
    readonly controls: RefObject<HTMLElement | null>;
    recordings: RecordingSummary[] | undefined;
}

export function useAudioPlayer({
    controls,
    recordings,
}: UseAudioPlayerProperties) {
    const audio = useRef<HTMLAudioElement>(null);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [previousVolume, setPreviousVolume] = useState(1);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isRepeat, setIsRepeat] = useState(false);
    const [isShuffle, setIsShuffle] = useState(false);
    const [isAutoPlay, setIsAutoPlay] = useState(false);
    const [currentRecordingIndex, setCurrentRecordingIndex] = useState(0);
    const [playbackRate, setPlaybackRate] = useState<PlaybackSpeed>(1);

    const safeCurrentIndex = Math.max(
        0,
        Math.min(currentRecordingIndex, (recordings?.length ?? 1) - 1),
    );
    if (currentRecordingIndex !== safeCurrentIndex)
        setCurrentRecordingIndex(safeCurrentIndex);

    const playAudio = async () => {
        if (!audio.current) return;
        try {
            await audio.current.play();
            setIsPlaying(true);
        } catch (error) {
            if (isAbortError(error)) return;
            console.error('Failed to play audio:', error);
            setIsPlaying(false);
        }
    };

    const pauseAudio = () => {
        if (!audio.current) return;
        audio.current.pause();
        setIsPlaying(false);
    };

    const togglePlayPause = () => {
        if (!recordings?.length) return;
        if (isPlaying) {
            pauseAudio();
        } else {
            void playAudio();
        }
    };

    const handlePrevious = () => {
        if (!recordings?.length) return;
        setCurrentRecordingIndex((previous) => Math.max(0, previous - 1));
    };

    const handleNext = () => {
        if (!recordings?.length) return;
        setCurrentRecordingIndex((previous) =>
            Math.min(recordings.length - 1, previous + 1),
        );
    };

    const handleShuffle = () => {
        if (!recordings?.length) return;
        if (isRepeat) setIsRepeat(false);
        if (isAutoPlay) setIsAutoPlay(false);
        const isNextIsShuffle = !isShuffle;
        if (isNextIsShuffle && recordings.length > 1) {
            let newIndex;
            do {
                newIndex = GetRandom(0, recordings.length - 1);
            } while (newIndex === safeCurrentIndex && recordings.length > 1);
            setCurrentRecordingIndex(newIndex);
        }
        setIsShuffle(isNextIsShuffle);
    };

    const handleRepeat = () => {
        if (isShuffle) setIsShuffle(false);
        if (isAutoPlay) setIsAutoPlay(false);
        setIsRepeat((previous) => !previous);
    };

    const handleAutoPlay = () => {
        if (isShuffle) setIsShuffle(false);
        if (isRepeat) setIsRepeat(false);
        setIsAutoPlay((previous) => !previous);
    };

    const handleRecordingSelect = (recording: RecordingSummary) => {
        if (!recordings) return;
        const newIndex = recordings.indexOf(recording);
        if (newIndex === -1) {
            return;
        }

        setCurrentRecordingIndex(newIndex);
        if (isShuffle) setIsShuffle(false);
    };

    const toggleMute = () => {
        if (volume === 0) {
            setVolume(previousVolume);
        } else {
            setPreviousVolume(volume);
            setVolume(0);
        }
    };

    const handleVolumeChange = (newVolume: number) => {
        setVolume(newVolume);
    };

    const handleTimeChange = (newTime: number) => {
        if (!audio.current) {
            return;
        }

        audio.current.currentTime = newTime;
        setTime(newTime);
    };

    const handleSpeedChange = (speed: PlaybackSpeed) => {
        setPlaybackRate(speed);
        if (audio.current) {
            audio.current.playbackRate = speed;
        }
    };

    const handleAudioEnded = () => {
        if (!recordings?.length) return;
        setCurrentRecordingIndex((previous) => {
            if (isShuffle && recordings.length > 1) {
                let newIndex;
                do {
                    newIndex = GetRandom(0, recordings.length - 1);
                } while (newIndex === previous && recordings.length > 1);
                return newIndex;
            }
            if (isAutoPlay && previous < recordings.length - 1) {
                return previous + 1;
            }
            if (!isRepeat) {
                setIsPlaying(false);
            }
            return previous;
        });
    };

    const keepPlaying = useEffectEvent(() => {
        if (isPlaying) void playAudio();
    });

    useEffect(() => {
        if (!recordings?.length || !audio.current) return;
        const recording = recordings[safeCurrentIndex];
        if (!recording) return;
        const newSource = GetRecordingURL(recording);
        if (!audio.current.src.endsWith(newSource)) {
            audio.current.src = newSource;
            audio.current.load();
            setTime(0);
            setDuration(0);
            keepPlaying();
        }
        audio.current.volume = volume;
        audio.current.playbackRate = playbackRate;
    }, [playbackRate, recordings, safeCurrentIndex, volume]);

    useEffect(() => {
        if (audio.current) {
            audio.current.volume = volume;
        }
    }, [volume]);

    useEffect(() => {
        if (audio.current) {
            audio.current.playbackRate = playbackRate;
        }
    }, [playbackRate]);

    const pauseOnLeave = useEffectEvent(pauseAudio);
    useLayoutEffect(() => () => pauseOnLeave(), []);

    const pressKey = useEffectEvent((event: KeyboardEvent) => {
        const { target } = event;
        const ownKeys =
            event.code === 'Space' ? PRESSED_BY_SPACE : MOVED_BY_ARROWS;
        if (
            !(target instanceof Element) ||
            target instanceof HTMLInputElement ||
            controls.current?.contains(target) !== true ||
            target.closest(ownKeys) !== null
        )
            return;
        if (!recordings?.length) return;
        switch (event.code) {
            case 'ArrowDown': {
                event.preventDefault();
                handleVolumeChange(
                    Math.max(0, Math.round((volume - 0.1) * 10) / 10),
                );
                break;
            }
            case 'ArrowLeft': {
                event.preventDefault();
                handleTimeChange(Math.max(0, time - 10));
                break;
            }
            case 'ArrowRight': {
                event.preventDefault();
                handleTimeChange(Math.min(duration, time + 10));
                break;
            }
            case 'ArrowUp': {
                event.preventDefault();
                handleVolumeChange(
                    Math.min(1, Math.round((volume + 0.1) * 10) / 10),
                );
                break;
            }
            case 'Space': {
                event.preventDefault();
                togglePlayPause();
                break;
            }
        }
    });

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => pressKey(event);
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const currentRecording = recordings?.[safeCurrentIndex];

    return {
        audioRef: audio,
        currentRecording,
        currentRecordingIdx: safeCurrentIndex,
        duration,
        handleAudioEnded,
        handleAutoPlay,
        handleNext,
        handlePrevious,
        handleRecordingSelect,
        handleRepeat,
        handleShuffle,
        handleSpeedChange,
        handleTimeChange,
        handleVolumeChange,
        isAutoPlay,
        isPlaying,
        isRepeat,
        isShuffle,
        playbackRate,
        setDuration,
        setTime,
        time,
        toggleMute,
        togglePlayPause,
        volume,
    };
}
