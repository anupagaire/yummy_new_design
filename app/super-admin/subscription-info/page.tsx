import { redirect } from 'next/navigation';

/**
 * The Subscriptions Info page was merged into /super-admin/restaurants.
 * Keep this route as a redirect so old bookmarks and links keep working.
 */
export default function SubscriptionInfoRedirect() {
  redirect('/super-admin/restaurants');
}
