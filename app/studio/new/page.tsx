import { requireRole } from '@/lib/auth';
import { activeCategories } from '@/lib/articles';
import Editor from '@/components/Editor';
import AiPanel from '@/components/AiPanel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'New article' };
export default async function New() {
  await requireRole('writer');
  const cats = await activeCategories();
  return <div className="space-y-3"><Editor cats={cats} /><AiPanel /></div>;
}
