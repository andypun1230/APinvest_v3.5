import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  AuthChangeEvent,
  AuthError,
  Session,
  User,
} from '@supabase/supabase-js';
import { hasSupabaseConfig, supabase } from '../lib/supabase';
import { AUTH_EMAIL_REDIRECT_URL } from '../config';

const AUTH_RESTORE_TIMEOUT_MS = 4_000;

type AuthActionError = {
  error?: boolean;
  code?: string;
  status?: number;
  message?: string;
};

type AuthContextType = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthActionError>;
  signUp: (email: string, password: string) => Promise<AuthActionError>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getAuthLogMessage(error: unknown) {
  const anyError = error as any;
  return String(anyError?.code || anyError?.message || 'unknown');
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs);
    }),
  ]);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        console.log('Initializing auth...');

        if (!hasSupabaseConfig) {
          console.warn('Auth restore skipped because Supabase env vars are not configured.');
          if (!mounted) return;
          setSession(null);
          setUser(null);
          return;
        }

        const { data, error } = await withTimeout(
          supabase.auth.getSession(),
          AUTH_RESTORE_TIMEOUT_MS,
          'getSession'
        );

        if (error) {
          console.warn('getSession failed:', getAuthLogMessage(error));
        }

        if (!mounted) return;

        setSession(data?.session ?? null);
        setUser(data?.session?.user ?? null);
      } catch (err) {
        console.warn('getSession restore skipped:', getAuthLogMessage(err));

        if (!mounted) return;

        setSession(null);
        setUser(null);
      } finally {
        if (mounted) {
          console.log('Auth initialization complete');
          setLoading(false);
        }
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, nextSession: Session | null) => {
        console.log('Auth state changed');

        if (!mounted) return;

        setSession(nextSession ?? null);
        setUser(nextSession?.user ?? null);
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  function toAuthActionError(error: AuthError | Error | null | undefined): AuthActionError {
    if (!error) {
      return {};
    }

    const anyError = error as any;
    const status = typeof anyError.status === 'number' ? anyError.status : undefined;
    return {
      error: true,
      message: typeof error.message === 'string' ? error.message : 'Auth request failed',
      code: typeof anyError.code === 'string' ? anyError.code : undefined,
      status,
    };
  }

  function isInvalidCredentialsError(error: AuthError | Error | null | undefined) {
    if (!error) {
      return false;
    }

    const anyError = error as any;
    const message = String(error.message || '').toLowerCase();
    const name = String(anyError.name || '').toLowerCase();
    const code = String(anyError.code || '').toLowerCase();

    return (
      anyError.status === 400 ||
      code.includes('invalid_credentials') ||
      message.includes('invalid login credentials') ||
      message.includes('invalid login') ||
      message.includes('wrong password') ||
      name.includes('authapierror')
    );
  }

  const signIn = async (
    email: string,
    password: string
  ): Promise<AuthActionError> => {
    if (!hasSupabaseConfig) {
      return {
        error: true,
        code: 'supabase_config_missing',
        message: 'Auth is not configured',
      };
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        console.warn('signIn failed:', getAuthLogMessage(error));
        if (isInvalidCredentialsError(error)) {
          return {
            error: true,
            code: 'invalid_credentials',
            status: (error as any).status,
            message: error.message,
          };
        }

        return toAuthActionError(error);
      }

      return {};
    } catch (error) {
      console.warn('signIn exception:', getAuthLogMessage(error));
      if (isInvalidCredentialsError(error as Error)) {
        return {
          error: true,
          code: 'invalid_credentials',
          status: (error as any)?.status,
          message: (error as Error).message,
        };
      }

      return toAuthActionError(error as Error);
    }
  };

  const signUp = async (
    email: string,
    password: string
  ): Promise<AuthActionError> => {
    if (!hasSupabaseConfig) {
      return {
        error: true,
        code: 'supabase_config_missing',
        message: 'Auth is not configured',
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: AUTH_EMAIL_REDIRECT_URL,
        },
      });

      if (error) {
        console.warn('signUp failed:', getAuthLogMessage(error));
        return toAuthActionError(error);
      }

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          error: true,
          code: 'email_exists',
          message: 'Email already exists',
        };
      }

      return {};
    } catch (error) {
      console.warn('signUp exception:', getAuthLogMessage(error));
      return toAuthActionError(error as Error);
    }
  };

  const signOut = async (): Promise<void> => {
    if (!hasSupabaseConfig) {
      setSession(null);
      setUser(null);
      return;
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.warn('signOut failed:', getAuthLogMessage(error));
    }
  };

  const value: AuthContextType = useMemo(
    () => ({
      user,
      session,
      loading,
      signIn,
      signUp,
      signOut,
    }),
    [user, session, loading]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return ctx;
}
