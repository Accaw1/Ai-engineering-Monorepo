import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { errorMessage, isAbort } from "@/services/api-client";
import { setSessionEndedHandler, staffClient, TOKEN_STORAGE_KEY, type AuthUser } from "@/services/staff-session";

type SessionState =
  | { status: "loading"; user: null }
  | { status: "ready"; user: AuthUser | null }
  | { status: "error"; user: null; error: string };

interface AuthContextValue {
  state: SessionState;
  notice: string;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signOut: (message?: string) => void;
  restore: () => Promise<void>;
  setUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading", user: null });
  const [notice, setNotice] = useState("");
  const revision = useRef(0);

  const restore = useCallback(async () => {
    const current = ++revision.current;
    staffClient.cancelPendingRequests();
    setState({ status: "loading", user: null });
    try {
      if (!staffClient.isAuthenticated()) {
        setState({ status: "ready", user: null });
        return;
      }
      const user: AuthUser = await staffClient.request("/auth/me");
      if (revision.current === current) setState({ status: "ready", user });
    } catch (error) {
      if (revision.current === current && !isAbort(error)) {
        setState({ status: "error", user: null, error: errorMessage(error) });
      }
    }
  }, []);

  useEffect(() => {
    setSessionEndedHandler((message) => {
      revision.current += 1;
      setState({ status: "ready", user: null });
      setNotice(message);
    });
    function syncSession(event: StorageEvent) {
      if (event.storageArea === localStorage && (event.key === TOKEN_STORAGE_KEY || event.key === null)) {
        setNotice("Your session changed in another tab.");
        void restore();
      }
    }
    window.addEventListener("storage", syncSession);
    void restore();
    return () => {
      revision.current += 1;
      setSessionEndedHandler(() => {});
      staffClient.cancelPendingRequests();
      window.removeEventListener("storage", syncSession);
    };
  }, [restore]);

  async function signIn(email: string, password: string) {
    const current = ++revision.current;
    setNotice("");
    const user: AuthUser = await staffClient.signIn(email, password);
    if (revision.current !== current) throw new DOMException("The session changed.", "AbortError");
    setState({ status: "ready", user });
    return user;
  }

  function signOut(message = "Signed out.") {
    try {
      staffClient.signOut();
      revision.current += 1;
      setState({ status: "ready", user: null });
      setNotice(message);
    } catch (error) {
      setState({ status: "error", user: null, error: errorMessage(error) });
    }
  }

  return <AuthContext.Provider value={{
    state, notice, signIn, signOut, restore,
    setUser: (user) => setState({ status: "ready", user }),
  }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("Authentication provider is missing.");
  return context;
}
