import { TenderLevelPage } from '@/components/tender-level-page';

export default function StateGovtTendersPage() {
  return (
    <TenderLevelPage
      presetLevel="STATE"
      heading="State Government Tenders"
      loadingLabel="Loading state tenders..."
    />
  );
}
