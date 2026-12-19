import { Redirect } from 'expo-router';

// Guests can land on the public home screen; authenticated users are routed by RootLayout.
export default function IndexRoute() {
  return <Redirect href="/home" />;
}
