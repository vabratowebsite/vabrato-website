import type { ReactNode } from "react";
import { ActivityIcon, BellIcon, CalendarIcon, CheckCircleIcon, DocumentIcon, HeartIcon, HomeIcon, MessageIcon, MoreIcon, RollerIcon, SearchIcon, SparkleIcon, TagIcon, UserIcon } from "@vabrato/ui/web";
import type { MemberNavKey } from "./nav";

/** The icon for a portal menu entry (decorative: the label names the link). */
export function navIcon(key: MemberNavKey, size = 22): ReactNode {
  switch (key) {
    case "buyer":
    case "seller":
      return <HomeIcon size={size} />;
    case "seller-performance":
      return <ActivityIcon size={size} />;
    case "documents":
    case "drafts":
    case "flyers":
      return <DocumentIcon size={size} />;
    case "messages":
      return <MessageIcon size={size} />;
    case "more":
      return <MoreIcon size={size} />;
    case "search":
      return <SearchIcon size={size} />;
    case "saved":
    case "searches":
    case "compare":
      return <HeartIcon size={size} />;
    case "tours":
      return <CalendarIcon size={size} />;
    case "sold":
    case "home-value":
      return <TagIcon size={size} />;
    case "pre-sale":
      return <RollerIcon size={size} />;
    case "assistant":
      return <SparkleIcon size={size} />;
    case "todos":
      return <CheckCircleIcon size={size} />;
    case "account":
      return <UserIcon size={size} />;
    case "alerts":
      return <BellIcon size={size} />;
  }
}
