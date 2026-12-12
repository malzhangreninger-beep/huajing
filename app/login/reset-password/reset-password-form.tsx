'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (password.length < 8 || password !== confirmation) {
      setError('请输入至少 8 位的新密码，并确认两次输入一致。');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { error: authError } = await createClient().auth.updateUser({ password });
      if (authError) {
        setError(authError.code === 'same_password'
          ? '新密码不能和原密码相同。'
          : authError.code === 'weak_password'
            ? '密码强度不足，请换一个更长且不常见的密码。'
            : '暂时无法保存密码，请重新申请重置邮件。');
        return;
      }
      router.replace('/journal');
      router.refresh();
    } catch {
      setError('连接失败，请稍后再试。');
    } finally {
      setSaving(false);
    }
  }

  const inputClass = 'mt-2 w-full rounded border border-[#d4c8b0] bg-[#fffefb] px-4 py-3';

  return (
    <form onSubmit={resetPassword} className="w-full max-w-[420px] space-y-4">
      <h1 className="mb-7 text-center text-2xl font-semibold">设置新密码</h1>
      <label className="block text-sm font-medium">
        新密码（至少 8 位）
        <input type="password" autoComplete="new-password" minLength={8} required disabled={saving}
          value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
      </label>
      <label className="block text-sm font-medium">
        确认新密码
        <input type="password" autoComplete="new-password" minLength={8} required disabled={saving}
          value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClass} />
      </label>
      <button type="submit" disabled={saving} className="w-full rounded bg-[#6e5945] px-4 py-3 font-medium text-[#faf7f2] disabled:opacity-60">
        {saving ? '正在保存…' : '保存新密码'}
      </button>
      {error && <p role="alert" className="text-sm text-[#a0522d]">{error}</p>}
      <Link href="/login" className="block text-center text-sm font-semibold text-[#4a3828] underline underline-offset-4">
        返回登录
      </Link>
    </form>
  );
}
