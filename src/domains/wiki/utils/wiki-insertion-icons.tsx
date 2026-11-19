import {
  AlertTriangle,
  BarChart2,
  CheckCircle2,
  Code2,
  FileText,
  Heading2,
  Image,
  Info,
  Lightbulb,
  List,
  ListChecks,
  Minus,
  Paperclip,
  Puzzle,
  Quote,
  Table2,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

const INSERTION_ICONS: Record<string, LucideIcon> = {
  'heading-2': Heading2,
  checklist: ListChecks,
  code: Code2,
  table: Table2,
  separator: Minus,
  image: Image,
  mermaid: Workflow,
  activity: CheckCircle2,
  toc: List,
  'child-pages': FileText,
  'attachments-list': Paperclip,
  'activity-list': BarChart2,
  'callout-info': Info,
  'callout-warning': AlertTriangle,
  'callout-tip': Lightbulb,
  'callout-success': CheckCircle2,
  'callout-decision': Quote,
};

export function wikiInsertionIcon(id: string): LucideIcon {
  return INSERTION_ICONS[id] ?? Puzzle;
}
