// Every page island is wrapped in <Page>. It checks the login, and gives the page
// TanStack Query, the logged-in user (useUser) and the message box (useFlash).
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { QueryClientProvider, useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { getAuth } from '../lib/api';
import { queryClient } from '../lib/query';
import type { Role, User } from '../lib/types';

const UserContext = createContext<User | null>(null);
const FlashContext = createContext<{ showMsg: (text: string) => void; showError: (err: unknown) => void } | null>(null);

// Returns the logged-in user. Only use inside a <Page roles={...}>.
export function useUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error('useUser() needs a <Page roles={...}> around it');
  return user;
}

// Show a green (showMsg) or red (showError) message at the top of the page.
export function useFlash() {
  const flash = useContext(FlashContext);
  if (!flash) throw new Error('useFlash() needs a <Page> around it');
  return flash;
}

// Without roles the page is public (the login page). With roles, anyone else is sent to the login page.
export function Page({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const [user] = useState(() => {
    const auth = getAuth();
    return auth?.user && (!roles || roles.includes(auth.user.role)) ? auth.user : null;
  });
  const allowed = !roles || user;
  useEffect(() => {
    if (!allowed) location.href = '/';
  }, [allowed]);
  if (!allowed) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <UserContext.Provider value={user}>
        <Flash>{children}</Flash>
      </UserContext.Provider>
    </QueryClientProvider>
  );
}

function Flash({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [flash] = useState(() => {
    const show = (text: string, type: 'ok' | 'err') => {
      setMsg({ text, type });
      clearTimeout(timer.current);
      if (type === 'ok') timer.current = setTimeout(() => setMsg(null), 5000);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    return {
      showMsg: (text: string) => show(text, 'ok'),
      showError: (err: unknown) => show(err instanceof Error ? err.message : String(err), 'err'),
    };
  });

  return (
    <FlashContext.Provider value={flash}>
      <div id="msg">{msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}</div>
      {children}
    </FlashContext.Provider>
  );
}

// useMutation with the usual extras: show the success message or the error,
// then refresh the lists (query keys) that the change affects.
export function useApiMutation<V, D = unknown>(
  mutationFn: (vars: V) => Promise<D>,
  opts: { refresh?: QueryKey[]; success?: string | ((data: D, vars: V) => string); onSuccess?: (data: D, vars: V) => void } = {},
) {
  const qc = useQueryClient();
  const { showMsg, showError } = useFlash();
  return useMutation({
    mutationFn,
    onSuccess: (data, vars) => {
      if (opts.success) showMsg(typeof opts.success === 'function' ? opts.success(data, vars) : opts.success);
      opts.onSuccess?.(data, vars);
    },
    onError: showError,
    onSettled: () => Promise.all((opts.refresh ?? []).map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}
