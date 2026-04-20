import { Suspense } from 'react';
import PlogApp from '@/components/PlogApp';

export default function CreatePage() {
  return (
    <Suspense>
      <PlogApp />
    </Suspense>
  );
}
