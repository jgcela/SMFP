// Data of each screen, cached so going back and forth between tabs is instant.
import { useQuery } from '@tanstack/react-query';

import { useSession } from './session';
import type { Calendar, Contact, Documents, Home, MyFamily, StaffFavorites, Volunteer, Wishlists } from './types';

function useApi<T>(path: string) {
  const { call, school, token } = useSession();
  return useQuery({ queryKey: [school?.slug, token ? 'in' : 'out', path], queryFn: () => call<T>(path), enabled: !!token });
}

export const useHome = () => useApi<Home>('home');
export const useCalendar = () => useApi<Calendar>('calendar');
export const useDocuments = () => useApi<Documents>('documents');
export const useMyFamily = () => useApi<MyFamily>('family');
export const useVolunteer = () => useApi<Volunteer>('volunteer');
export const useStaffFavorites = () => useApi<StaffFavorites>('staff-favorites');
export const useWishlists = () => useApi<Wishlists>('wishlists');
export const useContact = () => useApi<Contact>('contact');

export type Me = { family: { id: number; name: string; email: string }; school: { name: string; schoolYear: string; modules: string[] } };
export const useMe = () => useApi<Me>('me');
