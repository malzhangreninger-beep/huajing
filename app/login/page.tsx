'use client';

import { Suspense, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

function ConfirmationError() {
  const searchParams = useSearchParams();
  if (searchParams.get('error') !== 'auth_failed') return null;

  return (
    <p role="alert" className="mt-4 text-sm text-[#a0522d]">
      确认链接可能已过期，或是在其他浏览器打开的。若邮箱已验证，请直接登录。
    </p>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isRegistering = mode === 'register';
  const isRecovering = mode === 'recover';
  const minimumPasswordLength = isRegistering ? 8 : 6;
  const actionLabel = isRecovering ? '发送重置邮件' : isRegistering ? '注册' : '登录';

  function changeMode(next: typeof mode) {
    setMode(next);
    setPassword('');
    setNotice('');
    setError('');
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    if (!isRecovering && password.length < minimumPasswordLength) {
      setError(`密码至少需要 ${minimumPasswordLength} 位。`);
      return;
    }

    setError('');
    setNotice('');
    setLoading(true);

    try {
      const supabase = createClient();
      const credentials = { email: email.trim(), password };
      const callbackUrl = new URL('/auth/callback', window.location.origin);

      if (isRecovering) {
        callbackUrl.searchParams.set('flow', 'recovery');
        const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(credentials.email, {
          redirectTo: callbackUrl.href,
        });
        if (recoveryError) {
          setError(recoveryError.code === 'email_address_not_authorized'
            ? '这个邮箱无法接收重置邮件，请联系项目管理员。'
            : '暂时无法发送重置邮件，请稍后再试。');
          return;
        }
        setNotice('如果这个邮箱可以接收重置邮件，请查收并在当前浏览器打开邮件链接。');
        return;
      }

      const { data, error: authError } = isRegistering
        ? await supabase.auth.signUp({
            ...credentials,
            options: { emailRedirectTo: callbackUrl.href },
          })
        : await supabase.auth.signInWithPassword(credentials);

      if (authError) {
        switch (authError.code) {
          case 'email_not_confirmed':
            setError('请先点击邮箱里的确认链接，再回来登录。');
            break;
          case 'email_address_not_authorized':
            setError('验证邮件暂时只能发给项目团队邮箱。请联系项目管理员开通账号。');
            break;
          case 'over_email_send_rate_limit':
          case 'over_request_rate_limit':
            setError('请求过于频繁，请稍后再试。');
            break;
          case 'weak_password':
            setError('密码强度不足，请换一个更长且不常见的密码。');
            break;
          case 'invalid_credentials':
            setError('邮箱或密码不匹配。已有账号可以点「忘记密码」。');
            break;
          default:
            setError(isRegistering ? '暂时无法注册，请稍后再试或联系项目管理员。' : '暂时无法登录，请稍后再试。');
        }
        return;
      }

      if (isRegistering && !data.session) {
        setNotice('如果这是新账号，请查收确认邮件。如果已注册，请用原密码登录，或点「忘记密码」。');
        setMode('login');
        setPassword('');
        return;
      }

      router.replace('/journal');
      router.refresh();
    } catch {
      setError('连接失败，请稍后再试。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: '#faf7f2',
        color: '#2c2416',
        fontFamily: 'serif',
        padding: '4rem 1.5rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{ width: '100%', maxWidth: '420px' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h1 style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>画境</h1>
          <p style={{ fontSize: '0.95rem', color: '#645343' }}>
            {isRecovering ? '找回密码' : isRegistering ? '注册账号' : '登录创作日志'}
          </p>
        </div>

        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="邮箱"
          aria-label="邮箱"
          autoComplete="email"
          disabled={loading}
          required
          style={{
            width: '100%',
            padding: '0.85rem 1rem',
            fontSize: '1rem',
            fontFamily: 'serif',
            border: '1px solid #d4c8b0',
            borderRadius: '4px',
            backgroundColor: '#fffefb',
            color: '#2c2416',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />

        {!isRecovering && <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={isRegistering ? '密码（至少 8 位）' : '密码'}
          aria-label="密码"
          autoComplete={isRegistering ? 'new-password' : 'current-password'}
          disabled={loading}
          required
          minLength={minimumPasswordLength}
          style={{
            width: '100%',
            marginTop: '1rem',
            padding: '0.85rem 1rem',
            fontSize: '1rem',
            fontFamily: 'serif',
            border: '1px solid #d4c8b0',
            borderRadius: '4px',
            backgroundColor: '#fffefb',
            color: '#2c2416',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            marginTop: '1rem',
            padding: '0.85rem',
            fontSize: '1rem',
            fontFamily: 'serif',
            backgroundColor: loading ? '#897d69' : '#6e5945',
            color: '#faf7f2',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.2s',
          }}
        >
          {loading ? '处理中…' : actionLabel}
        </button>

        {error && (
          <p
            role="alert"
            style={{
              marginTop: '1rem',
              color: '#a0522d',
              fontSize: '0.9rem',
            }}
          >
            {error}
          </p>
        )}
        {notice && <p role="status" className="mt-4 text-sm text-[#645343]">{notice}</p>}
        <Suspense>
          <ConfirmationError />
        </Suspense>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 text-sm text-[#645343]">
          <button
            type="button"
            disabled={loading}
            onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}
            className="min-h-9 font-semibold text-[#4a3828] underline underline-offset-4 disabled:opacity-50"
          >
            {mode === 'login' ? '注册账号' : '返回登录'}
          </button>
          {mode === 'login' && (
            <button
              type="button"
              disabled={loading}
              onClick={() => changeMode('recover')}
              className="min-h-9 font-semibold text-[#4a3828] underline underline-offset-4 disabled:opacity-50"
            >
              忘记密码
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
