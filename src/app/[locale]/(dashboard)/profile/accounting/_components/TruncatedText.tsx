import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
import { cn } from '~/lib/utilities';

export function TruncatedText({
    className,
    text,
}: {
    readonly className: string;
    readonly text: string;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <span
                    className={cn(
                        'block truncate text-muted-foreground table-cards:max-w-full table-cards:whitespace-normal',
                        className,
                    )}
                >
                    <bdi>{text}</bdi>
                </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-80 wrap-anywhere whitespace-normal">
                <bdi>{text}</bdi>
            </TooltipContent>
        </Tooltip>
    );
}
