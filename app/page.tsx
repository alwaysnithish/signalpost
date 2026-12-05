import Home from '@/components/Home';
export const dynamic = 'force-dynamic';
export default function Page({ searchParams }: { searchParams: { f?: string; tab?: string } }) {
  return <Home lang="en" fmt={searchParams.f} tab={searchParams.tab} />;
}
