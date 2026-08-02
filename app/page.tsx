'use client';

import * as React from 'react';

export default function Home() {
  const [AppShell, setAppShell] = React.useState<React.ComponentType | null>(null);

  React.useEffect(() => {
    import('@/components/app-shell').then((m) => setAppShell(() => m.AppShell));
  }, []);

  if (!AppShell) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="text-sm text-muted-foreground">Loading Eureka AI…</div>
      </div>
    );
  }

  return <AppShell />;
}
