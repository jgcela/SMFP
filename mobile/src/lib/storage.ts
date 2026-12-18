// Small saved values: the chosen school and the session token. On phones they
// go to the system's secure storage (Keychain / Keystore); on the web, to localStorage.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export async function load(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

export async function save(key: string, value: string | null) {
  if (Platform.OS === 'web') {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, value);
}
