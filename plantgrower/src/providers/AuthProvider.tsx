import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { initPurchases, logOutPurchases } from "@/lib/purchases";

interface AuthState {
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  session: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // RevenueCat's app_user_id must be the Supabase uid (see purchases.ts).
  useEffect(() => {
    if (session?.user) void initPurchases(session.user.id);
  }, [session?.user?.id]);

  const signOut = async () => {
    await logOutPurchases();
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

/** Convenience: the signed-in user id. Only call inside authed routes. */
export function useUserId(): string {
  const { session } = useAuth();
  if (!session) throw new Error("useUserId called outside an authed route");
  return session.user.id;
}
