"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { PasswordChecklist } from "@/components/auth";
import { useToast } from "@/components/fx";
import { useProfile } from "@/components/shell";
import { ErrorBox, LoadingCards } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, formatApiError, supabase } from "@/lib/api";
import { displayName, initials as initialsOf } from "@/lib/initials";
import { useLoad, useSession } from "@/lib/session";
import { PASSWORDS_DIFFER, PROFILE_CURRENCIES, validateCountry as countryProblem, validateDisplayName, validatePassword } from "@/lib/validation";

type ProfileDraft = { name: string; country: string; currency: string };

export default function Profile() {
  const toast = useToast();
  const { signOut, user } = useSession();
  const { setProfile } = useProfile();
  const me = useLoad(() => api.me(), []);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [countryError, setCountryError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  if (me.error) return <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 md:px-6"><h1 className="sr-only">Profile</h1><ErrorBox error={me.error} onRetry={me.reload} /></main>;
  if (!me.data) return <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 md:px-6"><h1 className="sr-only">Profile</h1><div role="status" aria-label="Loading profile"><LoadingCards n={2} h="h-40" /></div></main>;

  const name = draft ? draft.name : (me.data.display_name ?? "");
  const country = draft ? draft.country : (me.data.home_country ?? "");
  const currency = draft ? draft.currency : (me.data.preferred_currency ?? "INR");
  const update = (patch: Partial<ProfileDraft>) => setDraft({ name, country, currency, ...patch });

  // The saved name, like the header, so both avatars change together when the profile is saved.
  const savedName = displayName(me.data.display_name, user?.user_metadata);
  const initials = initialsOf(savedName, me.data.email ?? user?.email);

  const validateCountry = (val: string): boolean => {
    const problem = countryProblem(val);
    setCountryError(problem);
    return problem === null;
  };

  const save = async () => {
    setSaveError(null);
    const cleanName = name.trim();
    const cleanCountry = country.trim().toUpperCase();
    const nameProblem = validateDisplayName(cleanName);
    if (nameProblem) {
      const msg = nameProblem;
      setSaveError(msg);
      document.getElementById("display_name")?.focus();
      toast({ text: msg, icon: "error" });
      return;
    }
    if (!validateCountry(cleanCountry)) {
      document.getElementById("home_country")?.focus();
      toast({ text: countryProblem(cleanCountry) ?? "", icon: "error" });
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateMe({
        display_name: cleanName || null,
        home_country: cleanCountry || null,
        preferred_currency: currency,
      });
      me.setData(updated);
      setProfile(updated);
      setDraft(null);
      toast({ text: "Profile saved", icon: "check_circle" });
    } catch (e) {
      const msg = formatApiError(e);
      setSaveError(msg);
      toast({ text: msg, icon: "error" });
    } finally {
      setSaving(false);
    }
  };

  const updatePassword = async () => {
    const problem = validatePassword(newPassword, me.data?.email ?? user?.email ?? "");
    if (problem) {
      setPwError(problem);
      toast({ text: problem, icon: "error" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(PASSWORDS_DIFFER);
      toast({ text: PASSWORDS_DIFFER, icon: "error" });
      return;
    }
    setPwError(null);
    setPwSaving(true);
    try {
      const { error } = await supabase().auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      toast({ text: "Password updated", icon: "lock" });
    } catch (e) {
      // A password Supabase still rejects (for example as weak) shows Supabase's own message.
      const msg = formatApiError(e);
      setPwError(msg);
      toast({ text: msg, icon: "error" });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 md:px-6">
      <p className="label text-coral-deep">Account</p>
      <h1 className="mt-1 text-[32px] font-extrabold tracking-tight">Profile</h1>

      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-5 md:p-6">
        <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
          <motion.span whileHover={{ rotate: 8, scale: 1.05 }} aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-slate text-xl font-bold text-white">{initials}</motion.span>
          <div className="min-w-0 flex-1"><p className="truncate text-lg font-bold text-slate">{savedName || "No name yet"}</p><p className="truncate text-sm text-muted" title={me.data.email ?? undefined}>{me.data.email}</p></div>
        </div>
        {me.data.ai_notice_ack_at && <span className="badge-mint ml-20 shrink-0 self-start sm:ml-0 sm:self-auto"><Icon name="verified" className="!text-[13px]" />AI notice accepted</span>}
      </motion.section>

      <motion.form noValidate aria-labelledby="details-heading" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} onSubmit={(e) => { e.preventDefault(); save(); }} className="card mt-5 space-y-5 p-5 md:p-6">
        <h2 id="details-heading" className="text-lg font-semibold">Details</h2>
        {saveError && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-coral/20 bg-coral-wash px-4 py-3 text-sm font-medium text-coral-deep">
            <Icon name="error" className="!text-[18px] shrink-0" />
            <span>{saveError}</span>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="display_name" className="label text-muted">Display name</label>
            <input id="display_name" name="name" autoComplete="name" value={name} onChange={(e) => { update({ name: e.target.value }); if (saveError) setSaveError(null); }} className="input mt-1.5" maxLength={60} />
          </div>
          <div>
            <label htmlFor="home_country" className="label text-muted">Home country (2 letters)</label>
            <input id="home_country" name="country" autoComplete="country-name" value={country} onChange={(e) => { update({ country: e.target.value }); if (countryError) validateCountry(e.target.value); if (saveError) setSaveError(null); }} onBlur={() => validateCountry(country)} aria-invalid={Boolean(countryError)} aria-describedby={countryError ? "country-error" : undefined} className={`input mt-1.5 uppercase ${countryError ? "!border-coral-deep focus:!border-coral-deep focus:!shadow-[0_0_0_3px_rgba(181,38,3,0.18)]" : ""}`} maxLength={2} placeholder="IN" />
            {countryError && <p id="country-error" role="alert" className="mt-1 text-xs font-semibold text-coral-deep">{countryError}</p>}
          </div>
          <div>
            <label htmlFor="preferred_currency" className="label text-muted">Preferred currency</label>
            <select id="preferred_currency" name="currency" autoComplete="transaction-currency" value={currency} onChange={(e) => { update({ currency: e.target.value }); if (saveError) setSaveError(null); }} className="input mt-1.5">{PROFILE_CURRENCIES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-hair pt-5">
          <button type="button" onClick={() => { setDraft(null); setCountryError(null); setSaveError(null); }} disabled={!draft || saving} className="btn-soft min-h-[44px] min-w-[44px] disabled:opacity-50">Reset</button>
          <motion.button type="submit" whileTap={{ scale: 0.96 }} disabled={saving} className="btn-primary min-h-[44px] min-w-[44px] disabled:opacity-60">{saving ? "Saving…" : "Save changes"}</motion.button>
        </div>
      </motion.form>

      <form noValidate aria-labelledby="password-heading" onSubmit={(e) => { e.preventDefault(); updatePassword(); }} className="card mt-5 space-y-5 p-5 md:p-6">
        <div>
          <h2 id="password-heading" className="text-lg font-semibold">Password</h2>
          <p className="text-xs text-muted">Update your password or complete a password reset link.</p>
        </div>
        {pwError && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-coral/20 bg-coral-wash px-4 py-3 text-sm font-medium text-coral-deep">
            <Icon name="error" className="!text-[18px] shrink-0" />
            <span>{pwError}</span>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new_password" className="label text-muted">New password</label>
            <input id="new_password" name="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => { setNewPassword(e.target.value); setPwError(null); }} minLength={8} aria-describedby="new-password-requirements" placeholder="At least 8 characters" className="input mt-1.5" />
            <PasswordChecklist password={newPassword} id="new-password-requirements" />
          </div>
          <div>
            <label htmlFor="confirm_password" className="label text-muted">Confirm password</label>
            <input id="confirm_password" name="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); setPwError(null); }} minLength={8} placeholder="Repeat new password" className="input mt-1.5" />
          </div>
        </div>
        <div className="flex justify-end border-t border-hair pt-5">
          <motion.button type="submit" whileTap={{ scale: 0.96 }} disabled={pwSaving || !newPassword} className="btn-dark min-h-[44px] disabled:opacity-50">{pwSaving ? "Updating…" : "Update password"}</motion.button>
        </div>
      </form>

      <section aria-labelledby="sign-out-heading" className="card mt-5 flex flex-wrap items-center justify-between gap-4 p-5 md:p-6">
        <div className="min-w-0 flex-1"><h2 id="sign-out-heading" className="text-base font-semibold text-slate">Sign out</h2><p className="text-sm text-muted">You can sign back in anytime.</p></div>
        <button type="button" onClick={signOut} className="btn-soft min-h-[44px] shrink-0"><Icon name="logout" className="!text-[16px]" />Sign out</button>
      </section>
    </main>
  );
}
