// Opening the school's links: web pages in the in-app browser, phone and email
// in the phone's own apps, uploaded documents through a short-lived link.
import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking } from 'react-native';

import { ApiError } from './api';
import type { AppLink } from './types';

type Call = <T>(path: string) => Promise<T>;

export async function openUrl(url: string) {
  if (!url) return;
  if (/^(tel|mailto):/i.test(url)) {
    await Linking.openURL(url).catch(() => Alert.alert('Could not open', url));
    return;
  }
  await WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));
}

export async function openLink(link: AppLink | null | undefined, call: Call) {
  if (!link) return;
  if (link.documentId) {
    try {
      const d = await call<{ url: string }>(`documents/${link.documentId}`);
      await openUrl(d.url);
    } catch (e) {
      Alert.alert('Document not available', e instanceof ApiError ? e.message : 'Try again in a moment.');
    }
    return;
  }
  await openUrl(link.url);
}
