import type { ReactNode } from 'react';
import Root, { metadataIn } from '@/components/Root';

export { viewport } from '@/components/Root';
export const metadata = metadataIn('en');

export default function Layout({ children }: { children: ReactNode }) {
  return <Root lang="en">{children}</Root>;
}
