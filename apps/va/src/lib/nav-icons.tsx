import type { ReactNode } from "react";
import { ActivityIcon, CalendarIcon, ChartIcon, DocumentCheckIcon, DocumentIcon, GlobeIcon, GridIcon, HomeIcon, MessageIcon, MoreIcon, SlidersIcon, SparkleIcon, StarIcon, UserIcon, UserPlusIcon, UsersIcon } from "@vabrato/ui/web";
import type { ConsoleEntry } from "./nav";

/** The icon for a console menu entry (decorative: the label names the link). */
export function consoleIcon(key: ConsoleEntry["key"], size = 22): ReactNode {
  switch (key) {
    case "today":
      return <GridIcon size={size} />;
    case "leads":
      return <UserPlusIcon size={size} />;
    case "members":
    case "vendors":
      return <UsersIcon size={size} />;
    case "messages":
      return <MessageIcon size={size} />;
    case "listings":
    case "listings-section":
      return <HomeIcon size={size} />;
    case "open-houses":
      return <CalendarIcon size={size} />;
    case "mls":
      return <ActivityIcon size={size} />;
    case "deals":
    case "deals-section":
      return <DocumentCheckIcon size={size} />;
    case "reports":
    case "reports-section":
    case "stats":
      return <ChartIcon size={size} />;
    case "cmas":
    case "presentations":
      return <DocumentIcon size={size} />;
    case "content":
    case "website-section":
      return <GlobeIcon size={size} />;
    case "featured":
      return <StarIcon size={size} />;
    case "assistant":
      return <SparkleIcon size={size} />;
    case "profile":
      return <UserIcon size={size} />;
    case "settings":
      return <SlidersIcon size={size} />;
    case "more":
      return <MoreIcon size={size} />;
  }
}
