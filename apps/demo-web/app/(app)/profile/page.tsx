"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { useToast } from "@/components/fx";
import { useProfile } from "@/components/shell";
import { ErrorBox, LoadingCards } from "@/components/states";
import { Icon } from "@/components/ui";
import { api, formatApiError, supabase } from "@/lib/api";
import { useLoad, useSession } from "@/lib/session";

type ProfileDraft = { name: string; country: string; currency: string };

export default function Profile() {
  const toast = useToast();
  const { signOut } = useSession();
  const { setProfile } = useProfile();
  const me = useLoad(() => api.me(), []);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  if (me.error) return <main className="mx-auto max-w-3xl px-4 py-8"><ErrorBox error={me.error} onRetry={me.reload} /></main>;
  if (!me.data) return <main className="mx-auto max-w-3xl px-4 py-8"><LoadingCards n={2} h="h-40" /></main>;

  const name = draft ? draft.name : (me.data.display_name ?? "");
  const country = draft ? draft.country : (me.data.home_country ?? "");
  const currency = draft ? draft.currency : (me.data.preferred_currency ?? "INR");
  const update = (patch: Partial<ProfileDraft>) => setDraft({ name, country, currency, ...patch });

  const initials = (name || me.data.email || "?").slice(0, 2).toUpperCase();

  const save = async () => {
    const cleanName = name.trim();
    const cleanCountry = country.trim().toUpperCase();
    if (cleanName.length > 60) {
      toast({ text: "Display name must be at most 60 characters.", icon: "error" });
      return;
    }
    if (cleanCountry && !/^[A-Z]{2}$/.test(cleanCountry)) {
      toast({ text: "Home country must be a 2-letter ISO code (e.g. IN, US).", icon: "error" });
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
      toast({ text: formatApiError(e), icon: "error" });
    } finally {
      setSaving(false);
    }
  };

  const updatePassword = async () => {
    if (newPassword.length < 8) {
      toast({ text: "New password must be at least 8 characters.", icon: "error" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ text: "Passwords do not match.", icon: "error" });
      return;
    }
    setPwSaving(true);
    try {
      const { error } = await supabase().auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      toast({ text: "Password updated", icon: "lock" });
    } catch (e) {
      toast({ text: formatApiError(e), icon: "error" });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 md:px-6">
      <p className="label text-coral">Account</p>
      <h1 className="mt-1 text-[32px] font-extrabold tracking-tight">Profile</h1>

      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card mt-6 flex items-center gap-5 p-6">
        <motion.span whileHover={{ rotate: 8, scale: 1.05 }} className="grid h-16 w-16 place-items-center rounded-full bg-slate text-xl font-bold text-white">{initials}</motion.span>
        <div className="flex-1"><p className="text-lg font-bold">{me.data.display_name ?? "No name yet"}</p><p className="text-sm text-muted">{me.data.email}</p></div>
        {me.data.ai_notice_ack_at && <span className="badge-mint"><Icon name="verified" className="!text-[13px]" />AI notice accepted</span>}
      </motion.section>

      <motion.form initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} onSubmit={(e) => { e.preventDefault(); save(); }} className="card mt-5 space-y-5 p-6">
        <h2 className="text-lg font-semibold">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="label text-muted">Display name</span><input value={name} onChange={(e) => update({ name: e.target.value })} className="input mt-1.5" maxLength={60} /></label>
          <label><span className="label text-muted">Home country (2 letters)</span><input value={country} onChange={(e) => update({ country: e.target.value })} className="input mt-1.5 uppercase" maxLength={2} placeholder="IN" /></label>
          <label><span className="label text-muted">Preferred currency</span>
            <select value={currency} onChange={(e) => update({ currency: e.target.value })} className="input mt-1.5"><option value="INR">INR ₹</option><option value="USD">USD $</option><option value="EUR">EUR €</option><option value="GBP">GBP £</option></select></label>
        </div>
        <div className="flex justify-end gap-2 border-t border-hair pt-5">
          <button type="button" onClick={() => setDraft(null)} disabled={!draft || saving} className="btn-soft disabled:opacity-50">Reset</button>
          <motion.button whileTap={{ scale: 0.96 }} disabled={saving} className="btn-primary disabled:opacity-60">{saving ? "Saving…" : "Save changes"}</motion.button>
        </div>
      </motion.form>

      <form onSubmit={(e) => { e.preventDefault(); updatePassword(); }} className="card mt-5 space-y-5 p-6">
        <div>
          <h2 className="text-lg font-semibold">Password</h2>
          <p className="text-xs text-muted">Update your password or complete a password reset link.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="label text-muted">New password</span><input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} placeholder="At least 8 characters" className="input mt-1.5" /></label>
          <label><span className="label text-muted">Confirm password</span><input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={8} placeholder="Repeat new password" className="input mt-1.5" /></label>
        </div>
        <div className="flex justify-end border-t border-hair pt-5">
          <motion.button whileTap={{ scale: 0.96 }} disabled={pwSaving || !newPassword} className="btn-dark disabled:opacity-50">{pwSaving ? "Updating…" : "Update password"}</motion.button>
        </div>
      </form>

      <section className="card mt-5 flex items-center justify-between p-6">
        <div><p className="font-semibold">Sign out</p><p className="text-sm text-muted">You can sign back in anytime.</p></div>
        <button onClick={signOut} className="btn-soft"><Icon name="logout" className="!text-[16px]" />Sign out</button>
      </section>
    </main>
  );
}
