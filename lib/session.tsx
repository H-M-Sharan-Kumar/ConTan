import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { hasSupabase, supabase } from './supabase';
import { session as api } from '@/services/api';
import * as mock from '@/services/mock';
import type { Profile } from '@/services/types';

const DEMO_KEY = 'cph.demo';
const ONBOARDED_KEY = 'cph.onboarded';

interface SessionValue {
  user: Profile | null;
  demo: boolean;
  ready: boolean;
  onboarded: boolean;
  finishOnboarding(): void;
  signIn(email: string, password: string): Promise<{ error: string | null; admin?: boolean }>;
  signUp(email: string, password: string, fullName: string): Promise<string | null>;
  startDemo(asAdmin?: boolean): void;
  isAdmin: boolean;
  signOut(): Promise<void>;
  reloadUser(): Promise<void>;
}

const Ctx = createContext<SessionValue | null>(null);

async function loadProfile(id: string) {
  const { data } = await supabase.from('profiles_view').select('*').eq('id', id).single();
  return (data as Profile) ?? null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [demo, setDemo] = useState(false);
  const [ready, setReady] = useState(false);
  const [onboarded, setOnboarded] = useState(true);

  const apply = (p: Profile | null, isDemo: boolean) => {
    api.demo = isDemo || !hasSupabase;
    api.userId = p?.id ?? null;
    setUser(p);
    setDemo(isDemo);
  };

  useEffect(() => {
    (async () => {
      setOnboarded((await AsyncStorage.getItem(ONBOARDED_KEY).catch(() => null)) === '1');
      const d = await AsyncStorage.getItem(DEMO_KEY).catch(() => null);
      if (d) apply(d === 'hod' ? mock.hod : mock.me, true);
      else if (hasSupabase) {
        const { data } = await supabase.auth.getSession();
        apply(data.session ? await loadProfile(data.session.user.id) : null, false);
      } else apply(null, false);
      setReady(true);
    })();
  }, []);

  const value: SessionValue = {
    user, demo, ready, onboarded,
    isAdmin: user?.role === 'admin' || user?.role === 'super_admin',
    finishOnboarding() {
      setOnboarded(true);
      AsyncStorage.setItem(ONBOARDED_KEY, '1').catch(() => {});
    },
    async signIn(email, password) {
      if (!hasSupabase) return { error: 'auth.offline' };
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) return { error: error.message };
      await AsyncStorage.removeItem(DEMO_KEY);
      const p = await loadProfile(data.user.id);
      apply(p, false);
      return { error: null, admin: p?.role === 'admin' || p?.role === 'super_admin' };
    },
    async signUp(email, password, fullName) {
      if (!hasSupabase) return 'auth.offline';
      const { error } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { full_name: fullName.trim() } } });
      return error ? error.message : null;
    },
    startDemo(asAdmin = false) {
      AsyncStorage.setItem(DEMO_KEY, asAdmin ? 'hod' : '1').catch(() => {});
      apply(asAdmin ? mock.hod : mock.me, true);
    },
    async signOut() {
      await AsyncStorage.removeItem(DEMO_KEY);
      if (hasSupabase && !demo) await supabase.auth.signOut();
      apply(null, false);
    },
    async reloadUser() {
      if (demo || !user) return setUser(user && { ...(mock.students.find((s) => s.id === user.id) ?? user) });
      setUser(await loadProfile(user.id));
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}

// Screens that need a signed-in student call this; guests are sent to Login.
export function useRequireUser() {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user, router]);
  return user;
}

// Admin screens: anyone who isn't an admin goes back to Home (RLS blocks them anyway).
export function useRequireAdmin(superOnly = false) {
  const { user, ready } = useSession();
  const router = useRouter();
  const ok = !!user && (user.role === 'super_admin' || (!superOnly && user.role === 'admin'));
  useEffect(() => {
    if (ready && !ok) router.replace(user ? '/' : '/login');
  }, [ready, ok, user, router]);
  return ok ? user : null;
}
