import PolicyPage from '@/components/PolicyPage';
export const metadata = { title: 'Editorial policy' };
export default function Page() { return <PolicyPage title="Editorial policy" paras={['Every story is reviewed by an editor. A different person must approve and publish it: nobody approves or publishes their own work.', 'Errors are corrected openly. A correction appears on the story with the date. Updates that add new information are labelled as updates.', 'Sources should be named where it is safe to do so. Stories that are withdrawn or removed keep a public record of that status.']} />; }
