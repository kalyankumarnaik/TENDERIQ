import { TenderLevelPage } from '@/components/tender-level-page';

export default function PsuTendersPage() {
  return (
    <TenderLevelPage
      presetLevel="PSU"
      heading="Public Sector Undertaking (PSU) Tenders"
      loadingLabel="Loading PSU tenders..."
    />
  );
}
