import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export type StaffRole = "admin" | "reviewer";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  role: StaffRole | null;
  profileName: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function fetchStaffRole(userId: string): Promise<StaffRole | null> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);

  if (error || !data || data.length === 0) {
    return null;
  }

  const roles = data.map((r) => r.role as string);
  if (roles.includes("admin")) return "admin";
  if (roles.includes("reviewer")) return "reviewer";
  return null;
}

async function fetchProfileName(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", userId)
    .maybeSingle();

  return data?.name ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<StaffRole | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      if (!data.session) {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      if (!nextSession) {
        setRole(null);
        setProfileName(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    let active = true;
    const id = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);

      Promise.all([fetchStaffRole(userId), fetchProfileName(userId)])
        .then(async ([staffRole, name]) => {
          if (!active) return;
          if (!staffRole) {
            await supabase.auth.signOut();
            setRole(null);
            setProfileName(null);
          } else {
            setRole(staffRole);
            setProfileName(name);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [session?.user?.id]);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw error;
    }

    if (!data.user) {
      throw new Error("AUTH_FAILED");
    }

    const staffRole = await fetchStaffRole(data.user.id);
    if (!staffRole) {
      await supabase.auth.signOut();
      throw new Error("UNAUTHORIZED_STAFF");
    }

    const name = await fetchProfileName(data.user.id);
    setRole(staffRole);
    setProfileName(name);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setRole(null);
    setProfileName(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        role,
        profileName,
        loading,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
