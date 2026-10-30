import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../../shared/components/toast';
import { registerWikiNavCacheClearer } from '../../shared/lib/wiki-nav-cache';

const queryClient = new QueryClient();

function WikiNavCacheBridge() {
  useEffect(() => {
    registerWikiNavCacheClearer(() => {
      void queryClient.removeQueries({ queryKey: ['wiki-nav'] });
      void queryClient.removeQueries({ queryKey: ['wiki-ancestors'] });
    });
    return () => registerWikiNavCacheClearer(null);
  }, []);
  return null;
}

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <WikiNavCacheBridge />
        <BrowserRouter>
          <ToastProvider>{children}</ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </React.StrictMode>
  );
}
