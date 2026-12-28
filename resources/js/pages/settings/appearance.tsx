import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';
import { useT } from '@/lib/i18n';
import { edit as editAppearance } from '@/routes/appearance';

export default function Appearance() {
    const t = useT();

    return (
        <>
            <Head title={t('Appearance')} />
            <section className="space-y-5">
                <Heading
                    variant="small"
                    title={t('Appearance')}
                    description={t('Light, dark, or follow your device.')}
                />
                <AppearanceTabs />
            </section>
        </>
    );
}

Appearance.layout = {
    breadcrumbs: [
        {
            title: 'Appearance settings',
            href: editAppearance(),
        },
    ],
};
