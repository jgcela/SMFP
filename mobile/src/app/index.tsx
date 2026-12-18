// The app's opening address: goes to the right place for the saved session.
import { Redirect } from 'expo-router';

import { useSession } from '@/lib/session';

export default function Start() {
  const { school, token } = useSession();
  if (!school) return <Redirect href="/school" />;
  if (!token) return <Redirect href="/sign-in" />;
  return <Redirect href="/home" />;
}
