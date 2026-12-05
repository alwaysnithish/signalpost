import PolicyPage from '@/components/PolicyPage';
export const metadata = { title: 'Privacy' };
export default function Page() { return <PolicyPage title="Privacy" paras={['We use essential cookies to keep you signed in and to protect the site. These are always on.', 'Analytics: if you accept, we recognise returning visitors with a random ID stored on your device. If you decline, we keep only anonymous totals. IP addresses are masked and deleted after 30 days.', 'Notifications stay on this site. Comments and community posts are reviewed after posting.']} />; }
