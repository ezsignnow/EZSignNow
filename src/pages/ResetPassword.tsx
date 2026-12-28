import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSpinner } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { LanguageSwitcher, useT } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";

/**
 * Where password reset emails lead. Supabase turns the link into a session
 * before this page renders its form, so having no user means the link has
 * expired, was already used, or the page was opened directly.
 */
export default function ResetPassword() {
  const t = useT();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== repeat) {
      setError(t("auth.reset.mismatch"));
      return;
    }

    setError("");
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (updateError) {
      setError(updateError.message || t("auth.reset.failed"));
      return;
    }
    toast({ title: t("auth.reset.done"), description: t("auth.reset.doneDetail") });
    navigate("/dashboard", { replace: true });
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <Link to="/">
            <BrandLogo />
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="bg-white border border-slate-200 shadow-md rounded-md overflow-hidden">
          {loading ? (
            <div className="p-10 text-center">
              <FontAwesomeIcon icon={faSpinner} className="h-6 w-6 animate-spin text-blue-600" />
            </div>
          ) : user ? (
            <>
              <div className="p-6 text-center border-b border-slate-100">
                <h1 className="text-2xl font-bold text-slate-900">{t("auth.reset.title")}</h1>
                <p className="text-xs text-slate-500 mt-2">{t("auth.reset.subtitle")}</p>
              </div>
              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password" className="text-xs font-semibold text-slate-700">{t("auth.reset.new")}</Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="h-10 border-slate-300 focus-visible:ring-blue-500"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="repeat-password" className="text-xs font-semibold text-slate-700">{t("auth.reset.repeat")}</Label>
                  <Input
                    id="repeat-password"
                    type="password"
                    autoComplete="new-password"
                    value={repeat}
                    onChange={(e) => setRepeat(e.target.value)}
                    required
                    minLength={6}
                    className="h-10 border-slate-300 focus-visible:ring-blue-500"
                  />
                </div>
                {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
                <Button type="submit" disabled={saving} className="w-full h-11 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white">
                  {saving && <FontAwesomeIcon icon={faSpinner} className="mr-2 h-4 w-4 animate-spin" />}
                  {t("auth.reset.save")}
                </Button>
              </form>
            </>
          ) : (
            <div className="p-6 text-center">
              <h1 className="text-2xl font-bold text-slate-900">{t("auth.reset.expired")}</h1>
              <p className="text-sm text-slate-600 mt-3">{t("auth.reset.expiredDetail")}</p>
              <Link to="/login" className="inline-block mt-6 text-sm font-semibold text-blue-600 hover:underline">
                {t("auth.reset.back")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
