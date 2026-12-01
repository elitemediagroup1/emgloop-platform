'use client';

import type { ReactNode } from 'react';
import { useFormState } from 'react-dom';

export function AvailabilityForm({ save, className, children }: {
  save: (previous: string, form: FormData) => Promise<string>;
  className?: string;
  children: ReactNode;
}) {
  const [error, action] = useFormState(save, '');
  return <form action={action} className={className}>
    {error && <p role="alert">{error}</p>}
    {children}
  </form>;
}
