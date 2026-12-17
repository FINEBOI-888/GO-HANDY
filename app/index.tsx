import { Redirect } from 'expo-router';

// The root URL should show authentication first, not bypass it to the marketplace.
export default function IndexRoute() {
  return <Redirect href="/login" />;
}
