import { useEffect, useState } from 'react';

const compactSidebar = '(max-width: 992px)';

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia(compactSidebar).matches);

  useEffect(() => {
    const media = window.matchMedia(compactSidebar);
    const updateCollapsed = (event) => setCollapsed(event.matches);
    media.addEventListener('change', updateCollapsed);
    return () => media.removeEventListener('change', updateCollapsed);
  }, []);

  return [collapsed, setCollapsed];
}
