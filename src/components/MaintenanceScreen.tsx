import { ShieldCheck, Wrench } from 'lucide-react';
import type { User } from 'firebase/auth';

interface MaintenanceScreenProps {
  message: string;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function MaintenanceScreen({
  message,
  user,
  onSignIn,
  onSignOut,
}: MaintenanceScreenProps) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[#FAF8F4] dark:bg-[#0E0F12] text-[#141517] dark:text-[#F3F4F6]">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] shadow-xl p-8 sm:p-10 text-center space-y-6">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 dark:bg-amber-400/15 flex items-center justify-center">
          <Wrench className="w-7 h-7 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        </div>

        <div className="space-y-2.5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">
            Maintenance Mode
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Pompeii is temporarily offline
          </h1>
          <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
            {message.trim() ||
              'We are updating our catalog and live inventory systems. Please check back shortly — your orders and saved items remain safe.'}
          </p>
        </div>

        <div className="pt-4 border-t border-[#EFEFEA] dark:border-[#232730] flex flex-col items-center gap-3">
          {user ? (
            <div className="space-y-2">
              <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                Signed in as <strong className="text-[#141517] dark:text-[#F3F4F6]">{user.email}</strong>
              </p>
              <button
                type="button"
                onClick={onSignOut}
                className="h-9 px-4 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold hover:border-amber-500 cursor-pointer"
              >
                Switch account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Admin sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
