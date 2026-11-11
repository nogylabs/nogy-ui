import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import MyWorkMobilePanels from '../components/my-work/MyWorkMobilePanels';
import MyWorkDesktopKanban from '../components/my-work/MyWorkDesktopKanban';

export default function MyWork() {
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  if (isMobileShell) return <MyWorkMobilePanels />;
  return <MyWorkDesktopKanban />;
}
