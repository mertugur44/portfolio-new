import type { ReactNode } from 'react';
import Root, { metadataIn } from '@/components/Root';

export { viewport } from '@/components/Root';
export const metadata = metadataIn('tr');

export default function Layout({ children }: { children: ReactNode }) {
  return <Root lang="tr">{children}</Root>;
}
