import { captureError } from '~/lib/observability/logger';

export async function checkImageLibrary(): Promise<void> {
    try {
        await import('sharp');
    } catch (error) {
        captureError(error, { tag: 'images' });
    }
}
