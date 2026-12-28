import { AccountDeletionEmail } from '~/lib/email/messages/account-deletion';
import { ContactFormEmail } from '~/lib/email/messages/contact-form';
import { DeviceCreatedEmail } from '~/lib/email/messages/device-created';
import { EmailChangeConfirmationEmail } from '~/lib/email/messages/email-change-confirmation';
import { EmailVerificationEmail } from '~/lib/email/messages/email-verification';
import { LocationCreatedEmail } from '~/lib/email/messages/location-created';
import { LoudnessAlertEmail } from '~/lib/email/messages/loudness-alert';
import { MagicLinkEmail } from '~/lib/email/messages/magic-link';
import { PasswordResetEmail } from '~/lib/email/messages/password-reset';
import { ReadingCreatedEmail } from '~/lib/email/messages/reading-created';
import { RecordingCreatedEmail } from '~/lib/email/messages/recording-created';
import { SignUpNotificationEmail } from '~/lib/email/messages/signup-notification';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const TEXT = textIn(Locale.English, 'email');
const TO = 'member@example.org';
const LINK = 'https://example.org/api/auth/link?token=invented';
const CODE = '481920';
const DEVICE = { deviceName: 'Balcony', locationName: 'Garden house' };

export const INVENTED_EMAILS = {
    accountDeletion: new AccountDeletionEmail(TEXT, TO, LINK),
    contactForm: new ContactFormEmail(
        TO,
        'Nina de Vries',
        'nina@example.org',
        '198.51.100.4',
        'Hello,\n\nWhich plant suits a balcony?\nNina',
    ),
    deviceCreated: new DeviceCreatedEmail(TEXT, TO, { ...DEVICE, deviceId: 7 }),
    emailChange: new EmailChangeConfirmationEmail(
        TEXT,
        TO,
        'new@example.org',
        LINK,
    ),
    emailVerification: new EmailVerificationEmail(TEXT, TO, LINK, {
        at: new Date('2026-12-24T00:10:00Z'),
        code: CODE,
    }),
    locationCreated: new LocationCreatedEmail(TEXT, TO, {
        locationId: 3,
        locationName: DEVICE.locationName,
    }),
    loudnessAlert: new LoudnessAlertEmail(TEXT, TO, {
        ...DEVICE,
        threshold: 70,
        value: 82.4,
    }),
    magicLink: new MagicLinkEmail(TEXT, TO, LINK, CODE),
    passwordReset: new PasswordResetEmail(TEXT, TO, LINK),
    readingCreated: new ReadingCreatedEmail(TEXT, TO, {
        ...DEVICE,
        sensorReadings: [
            { name: 'Temperature', unit: '°C', value: 21.4 },
            { name: 'Humidity', unit: '%', value: 48 },
        ],
    }),
    recordingCreated: new RecordingCreatedEmail(TEXT, TO, {
        ...DEVICE,
        durationSeconds: 12.4,
        fileName: 'Dec 24, 2026 - 00.10.wav',
    }),
    signUp: new SignUpNotificationEmail(
        TO,
        'invented-user',
        'nina@example.org',
        'Nina de Vries',
    ),
};
