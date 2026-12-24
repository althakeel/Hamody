'use client'

import { useSearchParams, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import SignInModal from '@/components/SignInModal'

export default function SignUpClient() {
  const params = useSearchParams();
  const router = useRouter();
  const [redirect, setRedirect] = useState('/');

  useEffect(() => {
    const redirectUrl = params.get('redirect_to') || '/';
    setRedirect(redirectUrl);
  }, [params]);

  return (
    <SignInModal
      open
      variant="page"
      defaultMode="register"
      onClose={() => router.push(redirect)}
    />
  );
}
