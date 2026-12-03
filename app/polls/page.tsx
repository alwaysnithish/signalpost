import PollList from '@/components/PollList';
export const metadata = { title: 'Polls' };
export default function Page() {
  return <div><h1 className="mb-3 text-2xl font-extrabold">Polls</h1><PollList /></div>;
}
