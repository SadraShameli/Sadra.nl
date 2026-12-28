import { fadePhotos } from '~/lib/site/fadePhotos';

export function PhotoFades() {
    return (
        <script
            dangerouslySetInnerHTML={{ __html: `(${fadePhotos.toString()})()` }}
        />
    );
}
