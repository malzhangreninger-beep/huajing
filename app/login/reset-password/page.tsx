import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ResetPasswordForm } from './reset-password-form';

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?error=auth_failed');

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf7f2] px-6 py-16 text-[#2c2416]">
      <ResetPasswordForm />
    </main>
  );
}
