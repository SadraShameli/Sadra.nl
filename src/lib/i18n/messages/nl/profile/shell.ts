import type { profileShellMessages } from '~/lib/i18n/messages/en/profile/shell';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchProfileShellMessages: Translated<
    typeof profileShellMessages
> = {
    account: 'Account',
    accountMenu: 'Accountmenu van {name}',
    loginEnded: {
        description:
            'Wat je op deze pagina hebt getypt, is niet opgeslagen, maar staat er nog. Log opnieuw in op een nieuw tabblad en kom daarna hier terug.',
        discard: 'Weggooien wat ik heb getypt',
        logIn: 'Opnieuw inloggen',
        title: 'Je bent niet meer ingelogd',
    },
    menu: 'Menu',
    menuDescription: 'Alle pagina’s van je profiel en de tools ernaast.',
    needsLogin: 'Inloggen nodig',
    notFound: {
        description: 'Dit adres bestaat niet, of de pagina is verwijderd.',
        title: 'Pagina niet gevonden',
        toOverview: 'Naar het overzicht',
    },
    openNavigation: 'Navigatie openen',
    pagesOf: 'Pagina’s van {tool}',
    profile: 'Profiel',
    section: 'Je profiel',
    toggleSidebar: 'Zijbalk tonen of verbergen',
    viewSite: 'Naar de site',
};
