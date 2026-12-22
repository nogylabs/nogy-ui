import { LifeBuoy, Circle, Square, CheckSquare, ListTodo, FileText, Bookmark, Bug, Wrench, Package, Settings, Database, Server, Flag, AlertCircle, AlertTriangle, XCircle, CheckCircle, Info, Clock, Hourglass, TrendingUp, Target, Zap, Activity, User, Users, UserPlus, Shield, Lock, Unlock, MessageSquare, Mail, Phone, Bell, BellRing, Inbox, File, FileCheck, Folder, Archive, Layers, Copy, GitBranch, GitMerge, Repeat, RotateCw, RefreshCw, ArrowRight, Star, Heart, Sparkles, Award, Trophy } from 'lucide-react';

export const curatedIcons={ LifeBuoy, Circle, Square, CheckSquare, ListTodo, FileText, Bookmark, Bug, Wrench, Package, Settings, Database, Server, Flag, AlertCircle, AlertTriangle, XCircle, CheckCircle, Info, Clock, Hourglass, TrendingUp, Target, Zap, Activity, User, Users, UserPlus, Shield, Lock, Unlock, MessageSquare, Mail, Phone, Bell, BellRing, Inbox, File, FileCheck, Folder, Archive, Layers, Copy, GitBranch, GitMerge, Repeat, RotateCw, RefreshCw, ArrowRight, Star, Heart, Sparkles, Award, Trophy };
export function curatedIcon(name?:string|null){
  return name&&Object.prototype.hasOwnProperty.call(curatedIcons,name)?curatedIcons[name as keyof typeof curatedIcons]:LifeBuoy;
}
