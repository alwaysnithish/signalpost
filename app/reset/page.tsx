import AuthForm from '@/components/AuthForm';
export default function Page({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  return <AuthForm mode="reset" sp={searchParams} />;
}
