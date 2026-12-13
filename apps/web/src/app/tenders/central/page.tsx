import { TenderLevelPage } from '@/components/tender-level-page';

export default function CentralTendersPage() {
  return (
    <TenderLevelPage
      presetLevel="CENTRAL"
      heading="Central Government Tenders"
      loadingLabel="Loading central tenders..."
    />
  );
}
