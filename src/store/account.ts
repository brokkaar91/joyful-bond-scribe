import { create } from 'zustand';

import { accountsAvailable } from '@/config/accounts';
import { currentAccount, deleteAccount, signOut, type Account, type AccountResult } from '@/services/account';

/** The optional account on this phone (src/services/account.ts). Empty and inert without Supabase keys. */
type AccountState = {
  loaded: boolean;
  account: Account | null;
  load: () => Promise<void>;
  set: (account: Account | null) => void;
  signOut: () => Promise<void>;
  remove: () => Promise<AccountResult>;
};

export const useAccount = create<AccountState>((set) => ({
  loaded: false,
  account: null,

  async load() {
    if (!accountsAvailable()) {
      set({ loaded: true });
      return;
    }
    set({ account: await currentAccount(), loaded: true });
  },

  set(account) {
    set({ account, loaded: true });
  },

  async signOut() {
    await signOut();
    set({ account: null });
  },

  async remove() {
    const r = await deleteAccount();
    if (r.ok) set({ account: null });
    return r;
  },
}));
