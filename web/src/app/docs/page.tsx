import { DocArticle } from '@/components/docs';
import { docs } from '@/lib/docs/content';

export default function DocsHome() {
  return <DocArticle page={docs[0]} />;
}
