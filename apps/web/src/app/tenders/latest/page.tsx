import { TenderLevelPage } from '@/components/tender-level-page';

export default function LatestTendersPage() {
  return (
    <TenderLevelPage
      heading="Latest Published Tenders"
      loadingLabel="Loading latest tenders..."
    />
  );
}
